/* =========================================================================
 * update.mjs —— 增量更新：生成清单 / 差异预览 / 字段级合并 / 冲突保留 / 回滚
 *
 * 设计（M4）：
 *  - delivery/generation-manifest.json 记录模板版本、规格哈希、每个输出文件的上次生成哈希、
 *    生成器管理字段、素材 UUID、以及「上次生成的内容快照」（用于字段级合并）
 *  - 更新时先重新生成到本次 run 的暂存目录，再逐文件决策：
 *      unchanged（用户没改）→ 用新生成覆盖
 *      user-edited + 可合并（content.ts / game.json / spec 派生字段）→ 字段级合并
 *      user-edited + 不可合并（scene/prefab/脚本）→ 保留用户文件 + 记录冲突 + 写候选
 *      user-asset（素材被替换）→ 保留用户素材
 *  - 冲突回执包含文件、字段、原因；回滚用 `forge restore --dir --run <id>`
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { newRunId, runProcess, readLatestRun } from './run.mjs';

const MANIFEST_REL = path.join('delivery', 'generation-manifest.json');
export const GENERATOR_VERSION = '2.0.0';
export const TEMPLATE_VERSION = 'native-cocos-3.8.8-v2';

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
export function hashFile(file) { try { return sha(fs.readFileSync(file)); } catch (e) { return null; } }

export function readManifest(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, MANIFEST_REL), 'utf8')); } catch (e) { return null; }
}

/** 规格规范化哈希（排除时间/历史等易变字段） */
export function specHash(spec) {
  const pick = { ...spec };
  delete pick.history;
  delete pick.__path;
  delete pick.__dir;
  return sha(Buffer.from(JSON.stringify(pick)));
}

function walkFiles(root, rel = '', out = []) {
  if (!fs.existsSync(root)) return out;
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (['library', 'temp', 'build', 'local', 'profiles', 'node_modules', 'delivery', 'shots', '.git'].includes(e.name)) continue;
    const r = rel ? rel + '/' + e.name : e.name;
    const abs = path.join(root, e.name);
    if (e.isDirectory()) walkFiles(abs, r, out);
    else out.push(r);
  }
  return out;
}

/** 生成清单：扫描工程（排除临时/交付目录） */
export function buildManifest(dir, { spec = null, runId = null, previous = null } = {}) {
  const files = {};
  for (const rel of walkFiles(dir)) {
    files[rel] = { sha256: hashFile(path.join(dir, rel)), bytes: fs.statSync(path.join(dir, rel)).size, kind: classify(rel) };
  }
  const assets = [];
  for (const rel of Object.keys(files)) {
    if (/^assets\/resources\//.test(rel)) assets.push({ path: rel, sha256: files[rel].sha256, kind: /\.(png|jpg|jpeg|webp)$/i.test(rel) ? 'sprite' : /\.(wav|mp3|ogg)$/i.test(rel) ? 'audio' : 'resource' });
  }
  const manifest = {
    schemaVersion: 1, generator: 'dsh-game-studio', generatorVersion: GENERATOR_VERSION, templateVersion: TEMPLATE_VERSION,
    runId: runId || (previous && previous.runId) || null,
    createdAt: new Date().toISOString(),
    specHash: spec ? specHash(spec) : (previous && previous.specHash) || null,
    specRef: spec ? { gameId: spec.gameId, title: spec.title, runtime: spec.runtime, levels: spec.levels && spec.levels.table ? spec.levels.table.length : 0 } : (previous && previous.specRef) || null,
    spec: spec ? stripForManifest(spec) : (previous && previous.spec) || null,
    files, assets,
    managedFields: managedFieldsOf(spec),
    contentSnapshot: readContentSnapshot(dir),
  };
  return manifest;
}

function stripForManifest(spec) {
  const o = JSON.parse(JSON.stringify(spec));
  delete o.history;
  return o;
}

function classify(rel) {
  if (rel === 'game.json') return 'generated-meta';
  if (rel === 'assets/scripts/game/content.ts') return 'generated-content';
  if (rel === 'assets/scenes/Main.scene' || /^assets\/prefabs\//.test(rel)) return 'generated-scene';
  if (/^assets\/scripts\//.test(rel)) return 'generated-script';
  if (/^assets\/resources\//.test(rel)) return 'generated-asset';
  if (/^settings\//.test(rel) || rel === 'package.json' || rel === 'tsconfig.json' || rel === '.gitignore') return 'generated-config';
  if (/^tools\//.test(rel)) return 'generated-tool';
  if (/^docs\//.test(rel) || rel === 'README.md') return 'generated-doc';
  if (/^design\//.test(rel)) return 'managed-design';
  if (/^production\//.test(rel)) return 'managed-production';
  return 'other';
}

function managedFieldsOf(spec) {
  if (!spec) return [];
  const out = [];
  for (const r of (spec.gameplay && spec.gameplay.rules) || []) out.push({ path: 'content.rules.' + r.key, source: r.origin, requirementId: r.requirementId || null });
  for (const l of (spec.levels && spec.levels.table) || []) out.push({ path: 'content.levels[' + l.id + ']', source: l.source ? 'spec' : 'default' });
  return out;
}

export function writeManifest(dir, manifest) {
  const file = path.join(dir, MANIFEST_REL);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(manifest, null, 2) + '\n');
  fs.renameSync(tmp, file);
  return file;
}

/* ------------------------------ 内容（content.ts）读写与合并 ------------------------------ */
export function readContentSnapshot(dir) {
  const file = path.join(dir, 'assets/scripts/game/content.ts');
  try {
    const text = fs.readFileSync(file, 'utf8');
    const i = text.indexOf('{'), j = text.lastIndexOf('}');
    return JSON.parse(text.slice(i, j + 1));
  } catch (e) { return null; }
}
export function writeContentSnapshot(dir, content) {
  const file = path.join(dir, 'assets/scripts/game/content.ts');
  fs.writeFileSync(file, '// @ts-nocheck\n/* 全部玩法内容（由游戏工坊从 game-spec.json 生成；可直接手改后重新构建） */\nexport const CONTENT = ' + JSON.stringify(content, null, 2) + ';\n');
}

/** 计算 old→new 的字段级差异（点路径 + 前后值） */
export function diffObjects(a, b, prefix = '', out = []) {
  if (a === b) return out;
  const aObj = a && typeof a === 'object', bObj = b && typeof b === 'object';
  if (!aObj || !bObj || Array.isArray(a) !== Array.isArray(b)) {
    out.push({ path: prefix || '$', before: a, after: b });
    return out;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) diffObjects(a[k], b[k], prefix ? prefix + '.' + k : k, out);
  return out;
}

function indexPath(arr, key) {
  const m = new Map();
  (arr || []).forEach((it, i) => m.set(it && it[key] != null ? String(it[key]) : String(i), i));
  return m;
}

/** 把「旧生成内容 → 新生成内容」的变化应用到「用户当前内容」上（保留用户其他改动） */
export function mergeContent(oldGen, newGen, userCur) {
  const merged = JSON.parse(JSON.stringify(userCur));
  const fields = [];
  const apply = (pathStr, before, after) => {
    const parts = pathStr.split('.').filter(Boolean);
    let node = merged;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i];
      if (node[key] == null || typeof node[key] !== 'object') node[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      node = node[key];
    }
    node[parts[parts.length - 1]] = JSON.parse(JSON.stringify(after));
    fields.push({ path: pathStr, before, after });
  };
  // levels：按 id 对齐，只更新生成侧真正变化的字段
  const oldLevels = (oldGen.levels || []), newLevels = (newGen.levels || []), userLevels = (merged.levels || []);
  const oldMap = new Map(oldLevels.map((l) => [l.id, l]));
  const userMap = indexPath(userLevels, 'id');
  for (const nl of newLevels) {
    const ol = oldMap.get(nl.id);
    const ui = userMap.has(String(nl.id)) ? userMap.get(String(nl.id)) : -1;
    if (ui < 0) { merged.levels.push(JSON.parse(JSON.stringify(nl))); fields.push({ path: 'levels[' + nl.id + ']', before: null, after: 'added' }); continue; }
    const ul = merged.levels[ui];
    const d = ol ? diffObjects(ol, nl, '') : [{ path: '$', before: null, after: nl }];
    for (const ch of d) {
      if (ch.path === '$') { merged.levels[ui] = JSON.parse(JSON.stringify(Object.assign({}, ul, nl))); fields.push({ path: 'levels[' + nl.id + ']', before: 'merged', after: 'merged' }); continue; }
      apply('levels.' + ui + '.' + ch.path, ch.before, ch.after);
    }
  }
  // 规格里删掉的关卡：从内容里移除（规格是关卡表的来源）
  const keepIds = new Set(newLevels.map((l) => String(l.id)));
  for (let i = merged.levels.length - 1; i >= 0; i--) {
    if (!keepIds.has(String(merged.levels[i] && merged.levels[i].id))) {
      merged.levels.splice(i, 1);
      fields.push({ path: 'levels[id=' + (userLevels[i] && userLevels[i].id) + ']', before: 'removed', after: null });
    }
  }

  // 顶层生成字段（rules/config/chapters/help/title 等）
  for (const k of ['rules', 'config', 'chapters', 'help', 'theme', 'controls', 'assets', 'saveDefaults', 'tagline', 'subtitle', 'title', 'gameId', 'slug', 'orientation', 'designResolution']) {
    if (JSON.stringify(oldGen[k]) === JSON.stringify(newGen[k])) continue;
    if (JSON.stringify(userCur[k]) === JSON.stringify(oldGen[k])) { merged[k] = JSON.parse(JSON.stringify(newGen[k])); fields.push({ path: k, before: oldGen[k], after: newGen[k] }); }
    else {
      // 用户改过同一块：尽力字段级合并
      const d = diffObjects(oldGen[k] || {}, newGen[k] || {}, '');
      for (const ch of d) apply(k + '.' + ch.path, ch.before, ch.after);
    }
  }
  return { content: merged, fields, changed: fields.length > 0 };
}

/* ------------------------------ 等价判定与元数据合并 ------------------------------ */
const VOLATILE_JSON = new Set(['createdAt', 'generatedAt', 'buildTime', 'updatedAt', 'exportedAt', 'savedAt']);

function stripVolatile(v) {
  if (Array.isArray(v)) return v.map(stripVolatile);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v)) { if (VOLATILE_JSON.has(k)) continue; o[k] = stripVolatile(v[k]); }
    return o;
  }
  return v;
}

/** 把 Cocos 导入回写的 meta 信息合并进生成版（保留 subMetas / syncNodeName 等运行期字段） */
function mergeMeta(stagedText, curText) {
  try {
    const a = JSON.parse(stagedText);
    const b = JSON.parse(curText);
    const out = Object.assign({}, b, a);
    if (a.subMetas && Object.keys(a.subMetas).length) out.subMetas = a.subMetas;
    else if (b.subMetas && Object.keys(b.subMetas).length) out.subMetas = b.subMetas;
    out.userData = Object.assign({}, b.userData || {}, a.userData || {});
    return JSON.stringify(out, null, 2) + '\n';
  } catch (e) { return stagedText; }
}

/** 语义等价：meta 只看标识字段（Cocos 导入会回写 subMetas/syncNodeName 等，不应算用户修改）；
 *  game.json 忽略 createdAt 之类易变字段 */
function equivalent(rel, stagedPath, curPath) {
  try {
    const a = fs.readFileSync(stagedPath, 'utf8');
    const b = fs.readFileSync(curPath, 'utf8');
    if (a === b) return true;
    if (rel.endsWith('.meta')) {
      const ja = JSON.parse(a), jb = JSON.parse(b);
      if (ja.uuid !== jb.uuid || ja.importer !== jb.importer || ja.ver !== jb.ver) return false;
      // imported / files / subMetas 是 Cocos 导入回写的运行期字段，生成器不写
      // （uuid 相同即同一资产，缺这些字段不需要覆盖用户已被导入的 meta）
      // 生成器写的 userData 是「要求」，Cocos 导入回写的额外键（syncNodeName 等）不算差异
      const ua = ja.userData || {}, ub = jb.userData || {};
      // redirect 指向 Cocos 导入生成的子资源 id（不同导入批次可能不同），不作为差异
      for (const k of Object.keys(ua)) { if (k === 'redirect') continue; if (JSON.stringify(ua[k]) !== JSON.stringify(ub[k])) return false; }
      return true;
    }
    if (rel === 'game.json' || rel.endsWith('settings.json')) {
      return JSON.stringify(stripVolatile(JSON.parse(a))) === JSON.stringify(stripVolatile(JSON.parse(b)));
    }
    return false;
  } catch (e) { return false; }
}

/* ------------------------------ 更新主流程 ------------------------------ */
/**
 * 计算更新方案（不落盘）。
 * stagedDir：已经用新规格生成好的完整工程（暂存）
 */
export function planUpdate({ dir, stagedDir, newSpec, runId }) {
  const prev = readManifest(dir);
  const stagedManifest = buildManifest(stagedDir, { spec: newSpec, runId });
  const plan = { runId, dir, prevManifest: !!prev, specChanged: !prev || (prev.specHash !== stagedManifest.specHash), entries: [], conflicts: [], additions: [], keptUser: [], mergedContent: null };
  const stagedFiles = walkFiles(stagedDir);
  const oldFiles = prev ? prev.files : {};
  for (const rel of stagedFiles) {
    const curPath = path.join(dir, rel);
    const curExists = fs.existsSync(curPath);
    const newHash = hashFile(path.join(stagedDir, rel));
    const curHash = curExists ? hashFile(curPath) : null;
    const prevHash = oldFiles[rel] ? oldFiles[rel].sha256 : null;
    const kind = classify(rel);
    if (kind === 'managed-design') continue; // 规格/追溯由 updateProject 直接写出
    if (!curExists) { plan.additions.push(rel); plan.entries.push({ rel, action: 'add', kind }); continue; }
    if (curHash === newHash || equivalent(rel, path.join(stagedDir, rel), curPath)) { plan.entries.push({ rel, action: 'unchanged', kind }); continue; }
    const userEdited = prevHash ? curHash !== prevHash : false;
    if (!userEdited) { plan.entries.push({ rel, action: 'overwrite', kind }); continue; }
    // 用户改过
    if (kind === 'generated-content') {
      const oldGen = (prev && prev.contentSnapshot) || null;
      const newGen = readContentSnapshot(stagedDir);
      const userCur = readContentSnapshot(dir);
      if (oldGen && newGen && userCur) {
        const m = mergeContent(oldGen, newGen, userCur);
        plan.mergedContent = { content: m.content, fields: m.fields };
        plan.entries.push({ rel, action: 'merge', kind, fields: m.fields.map((f) => f.path).slice(0, 40) });
        continue;
      }
    }
    if (kind === 'generated-asset' || kind === 'generated-config' || kind === 'generated-meta' || kind === 'generated-doc') {
      // 素材/配置/文档：素材保留用户替换；其余保留用户版本并记录候选
      const keep = kind === 'generated-asset' || kind === 'generated-config';
      plan.entries.push({ rel, action: keep ? 'keep-user' : 'candidate', kind });
      plan.keptUser.push(rel);
      if (!keep) plan.conflicts.push({ file: rel, reason: '用户修改过该文件，已保留用户版本并输出候选；确认后可手动替换', candidate: 'delivery/candidates/' + rel.replace(/\//g, '__') });
      continue;
    }
    plan.keptUser.push(rel);
    plan.conflicts.push({ file: rel, reason: '用户修改过生成文件；已保留用户版本，输出候选供人工比对', candidate: 'delivery/candidates/' + rel.replace(/\//g, '__') });
    plan.entries.push({ rel, action: 'candidate', kind });
  }
  plan.stagedManifest = stagedManifest;
  return plan;
}

/** 应用更新：写文件、写候选、更新清单、返回回执 */
export function applyUpdate({ dir, stagedDir, plan, run }) {
  const candidateDir = path.join(dir, 'delivery', 'candidates');
  const report = { runId: plan.runId, updated: [], added: [], keptUser: [], candidates: [], conflicts: plan.conflicts, contentFields: plan.mergedContent ? plan.mergedContent.fields : [], specChanged: plan.specChanged };
  for (const e of plan.entries) {
    const from = path.join(stagedDir, e.rel);
    const to = path.join(dir, e.rel);
    if (e.action === 'unchanged') continue;
    if (e.action === 'merge' && plan.mergedContent) {
      writeContentSnapshot(dir, plan.mergedContent.content);
      report.updated.push({ file: e.rel, action: 'field-merge', fields: e.fields });
      continue;
    }
    if (e.action === 'overwrite' || e.action === 'add') {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      if (fs.existsSync(to) && run && run.id) {
        const archive = path.join(dir, 'delivery', 'archive', run.id, e.rel);
        fs.mkdirSync(path.dirname(archive), { recursive: true });
        try { fs.copyFileSync(to, archive); } catch (err) { /* 归档失败不阻塞更新 */ }
      }
      fs.copyFileSync(from, to);
      (e.action === 'add' ? report.added : report.updated).push({ file: e.rel, action: e.action });
      continue;
    }
    if (e.action === 'keep-user') { report.keptUser.push(e.rel); continue; }
    if (e.action === 'candidate') {
      fs.mkdirSync(candidateDir, { recursive: true });
      const cand = path.join(candidateDir, e.rel.replace(/\//g, '__'));
      fs.copyFileSync(from, cand);
      report.candidates.push({ file: e.rel, candidate: path.relative(dir, cand).split(path.sep).join('/') });
      report.keptUser.push(e.rel);
    }
  }
  // 生成清单：以暂存清单为基线，但把用户保留/候选文件的当前哈希写回
  const manifest = JSON.parse(JSON.stringify(plan.stagedManifest));
  for (const rel of [...report.keptUser]) {
    const abs = path.join(dir, rel);
    const gen = (plan.stagedManifest.files || {})[rel] || {};
    if (fs.existsSync(abs)) {
      // 记住「上次生成版本」的哈希，用户当前哈希单独存：
      // 下次更新才能用生成哈希判断「用户是否改过」，而不是把用户版本当生成版本
      manifest.files[rel] = { sha256: gen.sha256 || null, bytes: gen.bytes != null ? gen.bytes : fs.statSync(abs).size, kind: classify(rel), userOwned: true, userSha256: hashFile(abs) };
    }
  }
  manifest.contentSnapshot = readContentSnapshot(dir);
  manifest.runId = plan.runId;
  writeManifest(dir, manifest);
  report.manifest = { file: MANIFEST_REL, files: Object.keys(manifest.files).length, specHash: manifest.specHash, userOwned: report.keptUser.length };
  return report;
}

/** 差异预览（人类可读） */
export function renderPlan(plan) {
  const lines = ['# 增量更新预览', '', `- spec 有变化：${plan.specChanged ? '是' : '否（等价重跑）'}`, `- 计划动作：${plan.entries.length} 个文件`];
  const byAction = plan.entries.reduce((m, e) => ((m[e.action] = (m[e.action] || 0) + 1), m), {});
  lines.push(`- 统计：${Object.entries(byAction).map(([k, v]) => k + ' ' + v).join(' / ')}`);
  if (plan.mergedContent) {
    lines.push('', '## 字段级更新（内容文件互不覆盖）', '');
    for (const f of plan.mergedContent.fields.slice(0, 60)) lines.push(`- ${f.path}: ${JSON.stringify(f.before)} → ${JSON.stringify(f.after)}`);
  }
  if (plan.conflicts.length) {
    lines.push('', '## 冲突（保留用户版本）', '');
    for (const c of plan.conflicts) lines.push(`- ${c.file}：${c.reason}`);
  }
  const byKind = (act) => plan.entries.filter((e) => e.action === act).map((e) => e.rel);
  for (const [act, title] of [['overwrite', '覆盖（用户未改）'], ['merge', '字段级合并'], ['keep-user', '保留用户版本'], ['candidate', '保留用户版本 + 候选']]) {
    const rels = byKind(act);
    if (!rels.length) continue;
    lines.push('', `## ${title}（${rels.length}）`, '');
    for (const r of rels.slice(0, 60)) lines.push('- ' + r);
    if (rels.length > 60) lines.push(`- …（其余 ${rels.length - 60} 个见回执 entries）`);
  }
  if (plan.additions.length) { lines.push('', '## 新增文件', ''); for (const a of plan.additions.slice(0, 60)) lines.push('- ' + a); }
  return lines.join('\n') + '\n';
}
