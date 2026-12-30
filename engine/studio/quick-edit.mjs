/* =========================================================================
 * engine/studio/quick-edit.mjs —— AI 直接修改（代码构建模型 + 精确替换 + 自动验收 + 失败回滚）
 *
 * 流程：选区/指令 → 采集相关源文件 → 大模型产出「精确查找替换」编辑 →
 *      校验唯一匹配 → 备份并应用 → game_check（含构建/浏览器/审计）→
 *      失败则回滚并恢复原验收状态；成功则保留备份与改动摘要。
 * 边界：只改展示/文案/交互/规则逻辑等源码；关卡数值/规则参数应走 game_spec update，
 *      模型若识别到这类需求会返回 needSpecUpdate 提示（由对话 Agent 完成）。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { resolveRoute, llmAvailable, studioJson, routeLabel, clip } from './llm.mjs';
import { collectFacts, pickSourceContext, listSourceFiles } from './projects.mjs';
import { buildSelectionPrompt, buildQuickEditGuard } from './prompts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_DIR = path.resolve(HERE, '..');
const REPO_DIR = path.resolve(ENGINE_DIR, '..');
const CLI = path.join(ENGINE_DIR, 'forge.mjs');

function runCli(argv, { timeout = 600000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...argv], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, cwd: REPO_DIR, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch (e) {} resolve({ code: -1, out, err: err + '\n(timeout)' }); }, timeout);
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: -2, out, err: String(e && e.message || e) }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err }); });
  });
}
function parseJsonOut(out) {
  const s = String(out || '');
  // CLI 前面可能混有 Cocos/构建日志（甚至带 {），从最后一个行首 { 开始尝试
  let idx = s.lastIndexOf('\n{');
  while (idx >= 0) {
    try { return JSON.parse(s.slice(idx + 1).trim()); } catch (e) { /* try earlier */ }
    idx = s.lastIndexOf('\n{', idx - 1);
  }
  const i = s.indexOf('{');
  if (i >= 0) { try { return JSON.parse(s.slice(i)); } catch (e) { /* ignore */ } }
  return null;
}
function readReportFile(dir) {
  for (const rel of ['cocos-check.json', 'godot-check.json', 'check-report.json']) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8')); } catch (e) { /* next */ }
  }
  return null;
}
function checksSummary(report) {
  const arr = (report && report.checks) || (report && report.report && report.report.checks) || [];
  return arr.map((c) => c.name + ':' + (c.status || (c.ok === true ? 'pass' : c.ok === false ? 'fail' : 'unknown')));
}
function failuresOf(report) {
  return (report && (report.failures || (report.delivery && report.delivery.failures) || (report.report && report.report.failures))) || [];
}

function findOccurrences(hay, needle) {
  if (!needle) return 0;
  let count = 0, idx = 0;
  while ((idx = hay.indexOf(needle, idx)) >= 0) { count++; idx += needle.length; if (count > 5) break; }
  return count;
}

function readReport(dir) {
  for (const rel of ['cocos-check.json', 'godot-check.json', 'check-report.json']) {
    try { const j = JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8')); return { file: rel, ok: j.ok, delivery: j.delivery && j.delivery.status, runId: j.runId, checks: (j.checks || []).map((c) => c.name + ':' + c.status) }; } catch (e) { /* next */ }
  }
  return null;
}

/**
 * 把上下文文件映射回**磁盘上的完整源码**（LLM 上下文可能因预算被截断；绝不能用截断文本做校验/写回/备份）。
 * 返回仅包含可安全编辑（工程内、普通文本、体积可控）的文件完整内容。
 */
function loadEditableFiles(project, context) {
  const root = path.resolve(project.dir);
  const map = {};
  for (const f of context) {
    const rel = String(f.rel || '').replace(/^\.\//, '');
    if (!rel) continue;
    const abs = path.resolve(root, rel);
    if (abs !== root && !abs.startsWith(root + path.sep)) continue;
    try {
      const st = fs.statSync(abs);
      if (!st.isFile() || st.size > 2_500_000) continue;
      const text = fs.readFileSync(abs, 'utf8');
      if (text.includes('\u0000')) continue;
      map[rel] = text;
    } catch (e) { /* skip unreadable */ }
  }
  return map;
}

/** 校验编辑是否可以应用（不落盘）。 */
function validateEdits(edits, fileMap) {
  const errors = [];
  if (!Array.isArray(edits) || !edits.length) { errors.push('模型没有给出 edits'); return errors; }
  const working = new Map();
  for (const [rel, text] of Object.entries(fileMap)) working.set(rel, text);
  edits.forEach((e, i) => {
    const n = i + 1;
    if (!e || typeof e !== 'object') { errors.push(`编辑#${n} 不是对象`); return; }
    let rel = String(e.file || '').replace(/^\.\//, '').trim();
    if (!rel) { errors.push(`编辑#${n} 缺少 file`); return; }
    if (!working.has(rel)) { errors.push(`编辑#${n} 目标文件不在已提供上下文中：${rel}（可用文件：${[...working.keys()].join(', ')}）`); return; }
    if (typeof e.find !== 'string' || !e.find.length) { errors.push(`编辑#${n} 缺少 find（精确原文）`); return; }
    if (typeof e.replace !== 'string') { errors.push(`编辑#${n} 缺少 replace`); return; }
    if (e.find === e.replace) { errors.push(`编辑#${n} find 与 replace 相同`); return; }
    const cur = working.get(rel);
    const c = findOccurrences(cur, e.find);
    if (c !== 1) { errors.push(`编辑#${n} 在 ${rel} 中 find 出现 ${c} 次（必须恰好 1 次；请带更多上下文使其唯一）`); return; }
    working.set(rel, cur.replace(e.find, () => e.replace));
  });
  return errors;
}

function applyEdits(edits, fileMap, { dryRun = false, backupDir = '', baseDir = '' } = {}) {
  const working = new Map();
  for (const [rel, text] of Object.entries(fileMap)) working.set(rel, text);
  const touched = new Set();
  edits.forEach((e) => {
    const rel = String(e.file || '').replace(/^\.\//, '').trim();
    const cur = working.get(rel);
    working.set(rel, cur.replace(e.find, () => e.replace));
    touched.add(rel);
  });
  if (dryRun) return { touched: [...touched], working };
  const root = path.resolve(baseDir || '.');
  for (const rel of touched) {
    const abs = path.resolve(root, rel);
    if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error('禁止写入工程目录之外：' + rel);
  }
  // 先完整备份（从完整源文件，而不是截断上下文），备份失败则一个字节都不写
  if (backupDir) {
    for (const rel of touched) {
      const dest = path.join(backupDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, fileMap[rel]);
      if (!fs.existsSync(dest)) throw new Error('备份失败：' + rel);
    }
  }
  for (const rel of touched) {
    const abs = path.resolve(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, working.get(rel));
  }
  return { touched: [...touched], working };
}

const SYSTEM = [
  '你是一名资深游戏工程师（前端/玩法/UI 都熟），负责按用户的自然语言要求对现有游戏做**小而精确**的修改。',
  '你只能输出 JSON：{"summary":"一句话说明改了什么","design":"为什么这样改（1–2句）","edits":[{"file":"相对路径","find":"文件中唯一出现的精确原文","replace":"替换后的文本"}],"needSpecUpdate":false,"specHint":"","needAgent":false,"agentHint":"","risk":""}',
  '硬性规则：',
  '1) edits[].file 必须是用户消息中列出的文件相对路径；find 必须从提供的原文中逐字符复制（包含缩进/换行/标点），且在该文件中**恰好出现一次**；如不唯一请扩大上下文直到唯一。',
  '2) 尽量小改动；不要重写整个文件；不要改导入/导出签名除非必要；保持 TypeScript/JavaScript 语法正确（Cocos 原生是 TS，注意类型/语法；HTML 是 ESM JS）。',
  '3) 选中区域优先：如果给了选区命中信息，只改与它直接相关的 UI/绘制/文案/规则；不要顺手改其他元素（例如选中暂停按钮就只改暂停按钮，不要顺带挪金币/其他 HUD）；不要顺手重构无关内容，不要改其他功能。',
  '3.5) edits 数组里的多个编辑必须互不重叠、按顺序应用后仍各自有效：同一处只改一次，通常 1–2 个 edits 就够；优先改最小范围。',
  '4) 不要改：build/、dist/、delivery/、production/、shots/、docs/、design/game-spec.json、cocos-check.json、godot-check.json、check-report.json、package.json（除非确实必要）。',
  '5) 若需求涉及「关卡数值/规则参数/标题等规格生成字段」（金币、血量、波次、目标、时限、倍率等），不要手改 content 里的生成字段；如同时有展示层可改则改展示层，并设置 needSpecUpdate=true、specHint 写明应如何通过 game_spec update 处理。',
  '6) 若你判断改动需要新增文件/复杂玩法重写而无法用精确替换完成，设置 needAgent=true 并用 agentHint 说明，edits 可为空。',
  '7) 只输出 JSON 对象，不要 Markdown 代码块、不要解释文字。',
].join('\n');

/**
 * 执行 AI 直接修改。
 * @returns {Promise<object>}
 */
export async function quickEdit(ctx, { project, agent = null, instruction = '', selection = null, selectionId = '', route = null, signal = null, dryRun = false, skipVerify = false } = {}) {
  const started = Date.now();
  const chosenRoute = route || resolveRoute(ctx, agent);
  const model = routeLabel(chosenRoute);
  if (!chosenRoute || !llmAvailable(ctx)) return { ok: false, code: 'E_NO_LLM', error: '当前没有可用的模型路由，无法直接修改；请使用「发送给 AI 修改」由对话 Agent 完成。', ms: Date.now() - started };
  if (!String(instruction || '').trim()) return { ok: false, code: 'E_NO_INSTRUCTION', error: '请先填写修改要求。', ms: Date.now() - started };
  const original=project.genre==='original';
  let source;
  if(original){
    try{source=JSON.parse(fs.readFileSync(path.join(project.dir,'design/game-spec.json'),'utf8')).gameplay.original.source;}
    catch(e){return {ok:false,code:'E_NO_SPEC',error:'请先恢复原创玩法规格 '+e.message};}
  }
  const context = original?[{rel:'game.js',text:source}]:pickSourceContext(project, { instruction, selection, maxFiles: 10, maxBytes: 62000 });
  if (!context.length) return { ok: false, code: 'E_NO_FILES', error: '没有找到可修改的源码文件。', ms: Date.now() - started };
  // LLM 上下文可能被截断（只给头尾）；编辑校验/写回/备份必须基于磁盘上的完整源文件
  const fileMap = original?{'game.js':source}:loadEditableFiles(project, context);
  if (!Object.keys(fileMap).length) return { ok: false, code: 'E_NO_FILES', error: '可编辑源文件无法读取或过大。', ms: Date.now() - started };
  const contextRels = context.map((f) => f.rel);
  const facts = collectFacts(project);
  const factsBrief = {
    title: project.title, engine: project.engine, genre: project.genre, levels: project.levels,
    checks: facts.report ? (facts.report.checks || []).map((c) => c.name + ':' + c.status) : null,
    visualIssues: facts.report && facts.report.visual ? (facts.report.visual.issues || []).slice(0, 5) : null,
    bot: facts.report && facts.report.botBatch ? facts.report.botBatch.summary : null,
    gatesNonPass: facts.gates ? facts.gates.nonPass : null,
    help: facts.content ? facts.content.help : null,
  };
  const hit = selection && selection.hit ? selection.hit : null;
  const selText = selection ? [
    `场景：${(selection.status && selection.status.sceneLabel) || '?'}；状态：${(selection.status && selection.status.status) || '?'}`,
    `选区归一化：x=${selection.rect && selection.rect.x} y=${selection.rect && selection.rect.y} w=${selection.rect && selection.rect.w} h=${selection.rect && selection.rect.h}（约 ${selection.pixel ? selection.pixel.w + '×' + selection.pixel.h : '?'}px）`,
    `命中：${hit ? (hit.kind === 'element' ? `节点 ${hit.path || hit.name} · 文字「${hit.label || ''}」${hit.button ? ' · 按钮' : ''}` : (hit.note || '区域')) : '无'}`,
    selection.pngPath ? `选区截图：${selection.pngPath}（可用 read_image 查看，本次文本对话未必附图片）` : '',
  ].filter(Boolean).join('\n') : '（未选区；按指令修改整个游戏的相关部分）';

  const filesBlock = context.map((f) => `<<<FILE:${f.rel}${f.truncated ? ' (已截断：只提供头尾；find 只能取可见部分)' : ''}>>>\n${f.text}\n<<<END:${f.rel}>>>`).join('\n\n');
  const userText = [
    `工程：${project.title || project.name}（${project.dir}）· engine=${project.engine}${project.genre && project.genre !== 'unknown' ? ' · genre=' + project.genre : ''}`,
    `修改要求：${String(instruction).trim()}`,
    `选中区域：\n${selText}`,
    `项目现状摘要：${JSON.stringify(factsBrief)}`,
    '可用源文件如下（只能改这些）：',
    filesBlock,
    '请输出修改 JSON（edits 用精确 find/replace）。',
  ].join('\n\n');

  // 1) 让模型产出编辑（校验失败时带错误重试一次）
  let edits = null, plan = null, errors = [];
  let prevErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const system = SYSTEM + (prevErr ? `\n\n上一次输出不可用，原因：\n${prevErr}\n请修正后重新输出完整 JSON。` : '');
    const out = await studioJson(ctx, { route: chosenRoute, system, userText, maxTokens: 3200, temperature: 0.2, effortMode: 'fast', signal }, { retry: true });
    if (!out.ok) { errors = [out.error || '模型调用失败']; prevErr = errors.join('；'); plan = null; continue; }
    const j = out.json || {};
    plan = {
      summary: String(j.summary || '').trim(),
      design: String(j.design || '').trim(),
      needSpecUpdate: !!j.needSpecUpdate,
      specHint: String(j.specHint || '').trim(),
      needAgent: !!j.needAgent,
      agentHint: String(j.agentHint || '').trim(),
      risk: String(j.risk || '').trim(),
    };
    if (plan.needAgent && (!Array.isArray(j.edits) || !j.edits.length)) {
      return { ok: false, code: 'NEED_AGENT', error: plan.agentHint || '该改动较复杂，建议交给对话 Agent 处理。', hint: plan.agentHint, plan, model, ms: Date.now() - started };
    }
    edits = Array.isArray(j.edits) ? j.edits : [];
    errors = validateEdits(edits, fileMap);
    // 若模型引用了上下文里存在但不可编辑的文件，提示更明确
    if (errors.length && edits.some((e) => e && e.file && contextRels.includes(String(e.file).replace(/^\.\//, '').trim()) && !Object.prototype.hasOwnProperty.call(fileMap, String(e.file).replace(/^\.\//, '').trim()))) {
      errors = errors.map((x) => x + '（该文件过大或非文本，无法直接改）');
    }
    if (!errors.length) break;
    prevErr = errors.join('\n');
  }
  if (errors.length || !edits || !edits.length) {
    if (plan && plan.needSpecUpdate && (!edits || !edits.length)) {
      return { ok: false, code: 'NEED_SPEC_UPDATE', error: plan.specHint || '这条修改涉及规格字段（关卡数值/规则参数），请用「发送给 AI 修改」让 Agent 走 game_spec update。', hint: plan.specHint, plan, model, ms: Date.now() - started };
    }
    return { ok: false, code: 'E_PLAN_INVALID', error: 'AI 给出的修改无法安全应用：' + errors.slice(0, 4).join('；'), errors, plan, model, ms: Date.now() - started };
  }
  if (plan && plan.needSpecUpdate && plan.specHint) {
    // 仍有可应用的展示层改动：继续，但在结果中带上提示
  }
  if (dryRun) {
    return { ok: true, dryRun: true, summary: plan.summary, design: plan.design, edits: edits.map((e) => ({ file: e.file, find: clip(e.find, 160), replace: clip(e.replace, 160) })), files: [...new Set(edits.map((e) => e.file))], plan, model, ms: Date.now() - started };
  }

  if(original){
    // game.js is a virtual view of guest source. Edits never touch the VM,
    // generated wrappers, or a host-executable JS file.
    const sourceText=applyEdits(edits,fileMap,{dryRun:true}).working.get('game.js');
    const {updateProject}=await import('../lib/forge.mjs');
    const result=await updateProject({dir:project.dir,previousSource:source,sourceText,check:!skipVerify});
    const info={summary:plan.summary,design:plan.design,plan,model,files:['design/game-spec.json','js/content.js'],
      runId:result.runId,backupDir:result.runId?'delivery/archive/'+result.runId:null,delivery:result.delivery};
    if(result.ok&&(skipVerify||result.delivery?.status==='pass'))return {...info,ok:true,ms:Date.now()-started};
    let rolledBack=false,restore;
    if(result.checkRun&&result.runId){
      const file=path.join(project.dir,'delivery/latest-run.json');
      if(JSON.parse(fs.readFileSync(file,'utf8')).runId===result.runId){
        const r=await runCli(['restore','--dir',project.dir,'--run',result.runId]);
        rolledBack=r.code===0;
        if(rolledBack)restore=parseJsonOut((await runCli(['check','--dir',project.dir])).out)?.delivery;
      }
    }
    return {...info,ok:false,code:result.error?.code||'E_VERIFY',error:result.error?.message||'原创规则未通过验收',
      rolledBack,restore,ms:Date.now()-started};
  }
  // 2) 备份并应用
  const editId = 'e' + new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const backupDir = path.join(project.dir, '.xiaobao', 'backups', editId);
  const before = readReport(project.dir);
  let applied;
  try {
    applied = applyEdits(edits, fileMap, { backupDir, baseDir: project.dir });
  } catch (e) {
    return { ok: false, code: 'E_APPLY', error: '写入失败：' + String((e && e.message) || e), plan, model, ms: Date.now() - started };
  }
  const record = {
    id: editId, at: new Date().toISOString(), model, instruction: String(instruction).trim(), summary: plan.summary, design: plan.design,
    edits: edits.map((e) => ({ file: e.file, find: clip(e.find, 220), replace: clip(e.replace, 220) })), files: applied.touched, backupDir: path.relative(project.dir, backupDir),
    before, result: null, trigger: 'quick-edit',
  };
  const writeRecord = (extra) => {
    try {
      const dir = path.join(project.dir, '.xiaobao', 'edits');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, editId + '.json'), JSON.stringify({ ...record, ...extra }, null, 2) + '\n');
      fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify({ ...record, ...extra }, null, 2) + '\n');
      // 保留最近 8 次
      const all = fs.readdirSync(dir).filter((f) => /^e\d/.test(f)).map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
      for (const d of all.slice(8)) fs.rmSync(path.join(dir, d.f), { force: true });
      const bdir = path.join(project.dir, '.xiaobao', 'backups');
      const baks = fs.readdirSync(bdir).map((f) => ({ f, t: fs.statSync(path.join(bdir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
      for (const d of baks.slice(8)) fs.rmSync(path.join(bdir, d.f), { recursive: true, force: true });
    } catch (e) { /* ignore */ }
  };

  // 3) 验收（game_check 含构建/浏览器/审计）
  if (skipVerify) {
    const result = { ok: true, editId, summary: plan.summary, design: plan.design, edits: record.edits, files: applied.touched, backupDir: record.backupDir, verified: false, needSpecUpdate: plan.needSpecUpdate, specHint: plan.specHint, risk: plan.risk, hint: plan.specHint || plan.agentHint, model, ms: Date.now() - started };
    writeRecord({ result: { ok: true, verified: false } });
    return result;
  }
  const checkRun = await runCli(['check', '--dir', project.dir], { timeout: 600000 });
  const parsedOut = parseJsonOut(checkRun.out);
  const fileReport = readReportFile(project.dir);
  const report = (parsedOut && (parsedOut.checks || parsedOut.delivery || parsedOut.stats || parsedOut.ok != null)) ? parsedOut : fileReport;
  // 以退出码 + 报告文件为准（CLI stdout 前可能混有构建日志）
  const checkOk = (checkRun.code === 0 || checkRun.code === 2) && !!report && report.ok !== false;
  const after = readReport(project.dir);
  if (checkOk) {
    const result = {
      ok: true, editId, summary: plan.summary, design: plan.design, edits: record.edits, files: applied.touched, backupDir: record.backupDir, verified: true,
      check: { ok: true, exitCode: checkRun.code, runId: report.runId || (report.run && report.run.id), delivery: report.delivery && report.delivery.status, checks: checksSummary(report), failures: failuresOf(report) },
      before, needSpecUpdate: plan.needSpecUpdate, specHint: plan.specHint, risk: plan.risk, hint: plan.specHint || plan.agentHint, model, ms: Date.now() - started,
    };
    writeRecord({ result: { ok: true, verified: true, check: result.check } });
    return result;
  }
  // 4) 验收失败：回滚源码 + 重跑验收恢复现场
  const rollbackErrors = [];
  for (const rel of applied.touched) {
    try {
      const bak = path.join(backupDir, rel);
      const dest = path.resolve(project.dir, rel);
      if (!fs.existsSync(bak)) throw new Error('备份文件不存在');
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(bak, dest);
      const okBytes = fs.readFileSync(dest).equals(fs.readFileSync(bak));
      if (!okBytes) throw new Error('回滚后字节与备份不一致');
    } catch (e) { rollbackErrors.push(rel + ': ' + String((e && e.message) || e)); }
  }
  let restore = null;
  try {
    const r2 = await runCli(['check', '--dir', project.dir], { timeout: 600000 });
    const rep2 = parseJsonOut(r2.out) || readReportFile(project.dir);
    restore = { exitCode: r2.code, ok: rep2 && rep2.ok !== false, delivery: rep2 && rep2.delivery && rep2.delivery.status, runId: rep2 && rep2.runId, checks: rep2 ? checksSummary(rep2) : null };
  } catch (e) { restore = { error: String((e && e.message) || e) }; }
  const result = {
    ok: false, code: 'E_CHECK_FAILED', error: '修改后的验收未通过，已回滚源码。' + (failuresOf(report).length ? '失败项：' + failuresOf(report).map((f) => f.name + '：' + String(f.msg || '').slice(0, 160)).join('；') : ''),
    editId, summary: plan.summary, design: plan.design, edits: record.edits, files: applied.touched, rollback: rollbackErrors.length ? { ok: false, errors: rollbackErrors } : { ok: true }, restored: restore,
    check: { ok: false, exitCode: checkRun.code, runId: report && report.runId, delivery: report && report.delivery && report.delivery.status, failures: failuresOf(report), checks: report ? checksSummary(report) : null },
    log: clip((checkRun.err || '') + (checkRun.out || ''), 1800), model, ms: Date.now() - started,
  };
  writeRecord({ result: { ok: false, code: result.code, error: result.error, rollback: result.rollback, check: result.check, restored: restore } });
  return result;
}

export function listEdits(project, limit = 8) {
  try {
    const dir = path.join(project.dir, '.xiaobao', 'edits');
    return fs.readdirSync(dir).filter((f) => /^e\d/.test(f)).map((f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { return null; } }).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, limit);
  } catch (e) { return []; }
}
export function readLatestEdit(project) {
  try { return JSON.parse(fs.readFileSync(path.join(project.dir, '.xiaobao', 'edits', 'latest.json'), 'utf8')); } catch (e) { return null; }
}
