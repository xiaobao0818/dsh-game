/* =========================================================================
 * forge.mjs ——「一句话 / 资料 → 完整游戏」编排器
 *
 * 运行时：html（Canvas2D 单文件）| cocos（Cocos Creator 3.8 工程）
 *   · cocos-bridge：旧版 Canvas2D 桥（兼容路径，保留）
 *   · cocos-native：原生 Cocos 工程（场景/Prefab/组件/序列化属性）
 *
 * M1 起所有构建与自检都在「本次 run」的独立暂存目录里完成，成功后原子发布；
 * 失败保留日志、旧产物原位可回退；同一工程写操作互斥。
 * ========================================================================= */
import fs from 'node:fs';
import os from 'node:os';
import { compileLevels, designFor, applyLevelPatch } from './design.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {buildOriginal,verifyOriginal} from './original.mjs';
import { parseBrief, explainPlan } from './brief.mjs';
import { loadGenreBuilders, GENRE_META } from './genres.mjs';
import { writeProject, renderHtml, renderCss } from './build.mjs';
import { writeCocosProject } from './cocos-build.mjs';
import { writeNativeProject } from './cocos-native.mjs';
import { buildNativeContent } from './native-content.mjs';
import { writeProduction, writeAcceptanceEvidence, loadProjectContent, analyze } from './studio.mjs';
import { checkCocos, buildCocos, publishCocosBuild, syncCocosTools } from './cocos-check.mjs';
import { writeGodotProject, GODOT_SUPPORTED_GENRES } from './godot-build.mjs';
import { checkGodot, buildGodot } from './godot-check.mjs';
import { Run, acquireLock, runProcess, errorReceipt, BusyError, isDir, readLatestRun } from './run.mjs';
import { buildSpecFromBrief, loadSpec, writeSpecArtifacts, validateSpec, specToPlan, buildTraceability } from './spec.mjs';
import { importSources } from './sources.mjs';
import { readContentSnapshot, buildManifest, writeManifest, planUpdate, applyUpdate, renderPlan, readManifest, specHash } from './update.mjs';
import { writeAgentContract } from './contract.mjs';

export const ENGINES = ['html', 'cocos', 'godot'];
export const RUNTIMES = ['html', 'cocos-native', 'cocos-bridge', 'godot-gdscript'];
export const ENGINE_OPTIONS = [
  { id:'html', name:'小宝自研原生 JS', label:'自研原生 · 默认', recommended:true, bestFor:'从玩法开发到离线交付，覆盖 2D 和轻量 3D', how:'独立 ES 模块、Canvas 2D / WebGL、Web Audio，零运行依赖' },
  { id:'godot', name:'Godot 4.8', label:'Godot · 复杂 3D 评估', recommended:false, bestFor:'需要模型、骨骼、物理世界的 3D 项目可定制接入', how:'现有自动生成器提供 merge / hook 的 GDScript 工程' },
  { id:'cocos', name:'Cocos Creator 3.8', label:'Cocos · 复杂工程', recommended:false, bestFor:'重度组件与 Prefab 工作流、多场景原生发行', how:'TS 组件、场景、Prefab 或兼容桥接' },
];
export const ENGINE_GENRE_SUPPORT = {
  html: [...Object.keys(GENRE_META),'original'], godot: GODOT_SUPPORTED_GENRES, 'godot-gdscript': GODOT_SUPPORTED_GENRES,
  'cocos-native':['merge','hook'], 'cocos-bridge':['horde','merge','sort','survivor','hook','idle'],
};
function route(plan, engine, runtime) {
  const text = plan.brief;
  const positive = text.replace(/(?:不要|不用|不使用|无需|排除|禁止|不选|不依赖|without|no\s+)\s*(?:用|使用)?\s*(?:godot|cocos|creator)(?:\s*(?:[、和或/]|以及)\s*(?:godot|cocos|creator))*/gi,'');
  const explicit = /自研|原生\s*(?:js|javascript)|html5?/i.test(positive) ? 'html'
    : /godot/i.test(positive) ? 'godot' : /cocos|creator\s*3/i.test(positive) ? 'cocos' : null;
  const is3d = plan.meta.dimension === '3d' || /3d|三维/i.test(text);
  const complex3d = is3d && /骨骼|模型|物理世界|开放世界|寻路|三维场景|地形|PBR|glTF|碰撞体/i.test(text);
  const heavy = /prefab|预制体|多场景|多端原生|复杂组件|原生发行/i.test(text);
  const preferred = complex3d ? 'godot' : heavy ? 'cocos' : 'html';
  const runtimeEngine = runtime?.startsWith('godot-') ? 'godot' : runtime?.startsWith('cocos-') ? 'cocos' : runtime;
  plan.engine = (['native','js','xiaobao'].includes(engine) ? 'html' : engine) || runtimeEngine || explicit || 'html';
  if (!ENGINES.includes(plan.engine) || (runtime && (!RUNTIMES.includes(runtime) || runtimeEngine !== plan.engine))) {
    throw Object.assign(new Error('引擎和运行时不匹配 ' + plan.engine + ' / ' + runtime),{code:'E_RUNTIME'});
  }
  plan.runtime = runtime || (plan.engine === 'godot' ? 'godot-gdscript' : plan.engine === 'html' ? 'html'
    : ENGINE_GENRE_SUPPORT['cocos-native'].includes(plan.genre) || heavy ? 'cocos-native' : 'cocos-bridge');
  plan.dimension = is3d ? '3d' : '2d';
  plan.renderer = plan.engine === 'html' ? plan.meta.renderer || 'canvas2d' : plan.runtime;
  plan.scope = plan.levelCount <= 10 ? 'minimal' : plan.levelCount <= 30 ? 'standard' : 'full';
  const open=plan.genre==='original';
  const supported = ENGINE_GENRE_SUPPORT[plan.runtime].includes(plan.genre) && (!open||!!plan.original);
  const rationale = complex3d ? '涉及模型或三维世界，需要单独实现 Godot 场景与交互' : heavy ? '复杂编辑器工作流可评估 Cocos 组件、资源与发行管线' : '自研原生 JS 可独立运行、调试和离线发布';
  const gaps = [...(plan.original?.gaps||[])];
  if (!supported) gaps.push(open&&plan.engine==='html' ? '需要编写独立玩法程序。Harness 可调用当前模型，命令行可传 --program 或 --files 导入原创程序' : '当前 ' + plan.runtime + ' 无 ' + plan.genre + ' 自动生成器');
  if (complex3d || (is3d && plan.meta.dimension !== '3d')) gaps.push('3D 模型、物理世界和场景需定制开发');
  if (heavy && plan.engine !== 'cocos') gaps.push('编辑器专用组件及原生发行需额外接入');
  plan.design = designFor(plan.genre,plan.levelCount,plan.original);
  plan.reason = { ...plan.reason, engine:plan.engine, runtime:plan.runtime, recommendedEngine: preferred,
    engineOptions:ENGINE_OPTIONS.map(e => ({...e,recommended:e.id === preferred})),
    scope: plan.scope, dimension:plan.dimension, renderer:plan.renderer,
    architecture:plan.engine === 'html' ? 'xiaobao-native' : plan.runtime,
    supported, rationale, gaps, design:plan.engine === 'html' ? plan.design : null };
  if (open) Object.assign(plan.reason,{genreReason:'独立玩法程序',mode:'original',requiresAuthoring:!plan.original,
    goal:plan.original?.goal,win:plan.original?.win,lose:plan.original?.lose,
    implementation:['提取玩家的行为、关键决策、状态变化和失败条件','独立编写 init / tap / draw / outcome / bot 与调参字段','逐关重放真实输入，验证首关失败路线，核查原始要求']});
  return plan;
}

export function planGame(brief, opts = {}) {
  const plan = parseBrief(brief,opts);
  plan.reason = explainPlan(plan);
  return route(plan, opts.engine, opts.runtime);
}
export function planFromSpec(spec, opts = {}) {
  const plan = specToPlan(spec, opts);
  plan.reason = { ...plan.reason, spec:spec.gameId, specVersion:spec.schemaVersion };
  route(plan,plan.engine,plan.runtime);
  plan.reason.gaps = [...new Set([...plan.reason.gaps,...(spec.designGaps || [])])];
  return plan;
}
function requireSupport(plan) {
  if (!plan.reason.supported) throw Object.assign(new Error(plan.reason.gaps.join('。')), {
    code:plan.genre==='original'&&plan.engine==='html'?'E_AUTHOR_REQUIRED':'E_ENGINE_GENRE'
  });
}
function planSources(sources,brief,opts) {
  const programs=sources.items.filter(i=>i.extraction?.data?.kind==='xiaobao.original.v1');
  if(programs.length+(opts.program?1:0)>1)throw new Error('只能指定一个原创玩法程序');
  const program=opts.program||programs[0]?.extraction.data;
  const text=sourcesTextOf({items:sources.items.filter(i=>!programs.includes(i)&&!['csv','brief','image'].includes(i.kind))});
  const primary=brief||sources.brief;
  const h1=text.match(/^#\s+(.+)$/m)?.[1];
  return planGame([primary,text.slice(0,18000)].filter(Boolean).join('\n'),{...opts,program,title:opts.title||h1?.trim()});
}

// Read exactly the same extracted material for planning, model creation and forge.
export function planInputs(brief,files=[],opts={},imported=null) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb-inputs-'));
  try{
    const sources=imported || importSources({dir,brief,files:files.map(f=>path.resolve(f)),copyRaw:false});
    if(sources.warnings?.length||sources.summary?.failed?.length)throw Object.assign(new Error('资料解析失败 '+JSON.stringify(sources.warnings)),{code:'E_SOURCE'});
    const material=sources.items.map(i=>'['+i.id+'] '+(i.extraction.blocks||[]).map(b=>b.text).join('\n')).join('\n');
    return {plan:planSources(sources,brief,opts),sources,material:imported&&brief?brief+'\n'+material:material};
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
function sourcePlan(sources, brief, opts) {
  const primary=brief||sources.brief;
  const plan=planSources(sources,brief,opts);
  requireSupport(plan);
  const spec = buildSpecFromBrief({plan,sources,brief:primary});
  const validation = validateSpec(spec);
  if (opts.levels && Number(opts.levels) !== spec.levels.table.length) throw new Error('关卡表行数与指定的关卡数不一致');
  return {spec,plan:planFromSpec(spec),validation};
}

export async function proveDraft(sources,brief,opts,program) {
  const {spec,plan,validation}=sourcePlan(sources,brief,{...opts,genre:'original',program});
  if(!validation.ok)throw new Error(JSON.stringify(validation.errors));
  const content=buildOriginal(plan);
  const mapping=compileLevels(content,spec);
  if(mapping.unmapped.length)throw new Error('把资料列接入 tuning 和规则 '+mapping.unmapped.join(','));
  return verifyOriginal(content,plan.original.probes);
}

function buildContent(plan, builder) {
  const content = builder.buildContent({
    theme: plan.theme, title: plan.title, subtitle: plan.subtitle, tagline: plan.tagline,
    levelCount: plan.levelCount, seed: plan.seed, brief: plan.brief,
  });
  content.title = content.title || plan.title;
  content.theme = content.theme || plan.theme;
  content.orientation = plan.orientation;
  content.slug = content.slug || (plan.genre + '-' + plan.seed.toString(36));
  content.config = { ...(content.config || {}), seed: plan.seed, orientation: plan.orientation };
  return content;
}

/* ------------------------------------------------------------------ 回执 */
function deliveryOf(status, failures = [], missing = []) { return { status, failures, missing }; }

function receiptBase(run, kind) {
  return {
    ok: true, engine: run.engine, runId: run.id, runDir: run.rel(run.root), kind,
    startedAt: run.startedAt, delivery: deliveryOf('incomplete'),
  };
}

function summarizeChecks(report) {
  if (!report) return null;
  return {
    ok: report.ok, delivery: report.delivery || null, runId: report.runId || null,
    startedAt: report.startedAt || null, endedAt: report.endedAt || null,
    checks: (report.checks || []).map((c) => ({ name: c.name, status: c.status, msg: c.msg || null })),
    failures: (report.failures || []).slice(0, 10),
    warnings: (report.warnings || []).slice(0, 10),
    stats: report.stats || {},
    browser: report.browser ? { status: report.browser.status, attempted: report.browser.attempted, diag: report.browser.diag || null } : null,
  };
}

function publishHtml(run, built, reportPath, report) {
  const destination = path.join(run.dir,'dist',path.basename(built.file));
  const entries = [{from:built.file,to:destination}];
  const shots = path.join(path.dirname(reportPath),'shots');
  if (isDir(shots)) {
    for (const f of fs.readdirSync(shots)) {
      const copy = path.join(run.staging,'shot-'+f);
      fs.copyFileSync(path.join(shots,f),copy);
      entries.push({from:copy,to:path.join(run.dir,'shots',f)});
    }
  }
  report.stats.singlefile.file = run.rel(destination);
  report.evidence = {runId:run.id,runDir:run.rel(run.root),publishedAt:new Date().toISOString()};
  const copy = path.join(run.staging,'check-report.json');
  fs.writeFileSync(copy,JSON.stringify(report,null,2)+'\n');
  entries.push({from:copy,to:path.join(run.dir,'check-report.json')});
  return run.publish(entries)[0];
}

/* ------------------------------------------------------------------ forge */
export async function forge(opts) {
  const { brief, files = [], dir, genre, theme, levels, title, seed, engine, check = true, overwrite = false, browser = true, specPath = '', orientation, runtime } = opts || {};
  if (!dir) return errorReceipt(Object.assign(new Error('缺少 dir（生成目录，建议绝对路径）'), { code: 'E_ARG' }));
  if (specPath && (files.length||opts.program)) return errorReceipt(Object.assign(new Error('spec 与 files 不能同时提供'),{code:'E_ARG'}));
  if (!String(brief || '').trim() && !specPath && !files.length && !opts.program) return errorReceipt(Object.assign(new Error('缺少 brief（一句话玩法描述）或 spec（规格文件）'), { code: 'E_ARG' }));
  const target = path.resolve(dir);
  if (fs.existsSync(target) && isDir(target) && fs.readdirSync(target).filter((f) => f !== '.DS_Store').length > 0 && !overwrite) {
    return errorReceipt(Object.assign(new Error(`目录已存在且非空：${target}（如确认覆盖请传 overwrite=true）`), { code: 'E_DIR_NOT_EMPTY' }));
  }
  fs.mkdirSync(target, { recursive: true });

  let lock;
  try { lock = acquireLock(target); } catch (e) {
    if (e instanceof BusyError) return errorReceipt(e);
    throw e;
  }
  const runEngine0 = ENGINES.includes(engine) ? engine : (/godot/i.test(brief || '') ? 'godot' : (/cocos|creator\s*3/i.test(brief || '') ? 'cocos' : 'html'));
  const run = new Run({ dir: target, command: 'forge', engine: runEngine0, argv: process.argv.slice(2) });
  const receipt = receiptBase(run, 'forge');
  try {
    let plan, content, spec = null;
    if (specPath) {
      const loaded = loadSpec(path.resolve(specPath));
      const v = validateSpec(loaded);
      if (!v.ok) {
        run.finish('fail', { error: { code: 'E_SPEC_INVALID', message: '规格校验失败', issues: v.errors } });
        fs.writeFileSync(path.join(run.root, 'receipt.json'), JSON.stringify({ ...receipt, ok: false, error: { code: 'E_SPEC_INVALID', message: '规格校验失败', issues: v.errors }, delivery: deliveryOf('fail', v.errors) }, null, 2));
        return { ...receipt, ok: false, error: { code: 'E_SPEC_INVALID', message: '规格校验失败', issues: v.errors }, delivery: deliveryOf('fail', v.errors) };
      }
      if ((genre && genre!==loaded.gameplay.genre) || (levels!=null && Number(levels)!==loaded.levels.table.length)) {
        throw Object.assign(new Error('玩法或关卡数量与规格冲突，请先修改规格'),{code:'E_SPEC_CONFLICT'});
      }
      parseBrief(loaded.brief,{genre:loaded.gameplay.genre,theme,levels,seed,orientation});
      spec = loaded;
      plan = planFromSpec(spec,{genre,theme,levels,title,seed,engine,runtime,orientation});
      Object.assign(spec,{title:plan.title,seed:plan.seed,engine:plan.engine,runtime:plan.runtime,orientation:plan.orientation,
        designResolution:plan.portrait ? {width:720,height:1280} : {width:1280,height:720}});
      spec.gameplay.theme=plan.theme.id;
      const effective = validateSpec(spec);
      if (!effective.ok) throw Object.assign(new Error(JSON.stringify(effective.errors)),{code:'E_SPEC_INVALID'});
      receipt.spec = { gameId: spec.gameId, schemaVersion: spec.schemaVersion, path: path.relative(target, path.resolve(specPath)) || specPath };
    } else {
      const options = {genre,theme,levels,title,seed,engine,runtime,orientation,program:opts.program};
      if (!files.length) plan = planGame(brief,options);
      if (files.length || plan.engine === 'html') {
        if (plan) { receipt.plan = plan.reason; requireSupport(plan); }
        const sources = importSources({dir:target,files,brief:brief || (!files.length&&opts.program?.goal) || '',runId:run.id});
        receipt.sourceWarnings = [...sources.warnings,...sources.summary.failed,...sources.summary.harnessRequired];
        if (sources.warnings.length || sources.summary.failed.length) throw Object.assign(new Error('资料导入失败 ' + JSON.stringify(receipt.sourceWarnings)),{code:'E_SOURCE'});
        const result = sourcePlan(sources,brief,options);
        if (!result.validation.ok) throw Object.assign(new Error(JSON.stringify(result.validation.errors)),{code:'E_SPEC_INVALID'});
        ({plan,spec} = result);
        receipt.spec = {gameId:spec.gameId,schemaVersion:spec.schemaVersion,path:'design/game-spec.json'};
      }
    }
    receipt.plan = plan.reason;
    requireSupport(plan);
    run.engine = plan.engine;
    receipt.engine = plan.engine; receipt.runtime = plan.runtime;

    const builders = plan.original?{}:await loadGenreBuilders();
    const builder = plan.original ? {buildContent:()=>buildOriginal(plan)} : builders[plan.genre];
    if (!builder || typeof builder.buildContent !== 'function') {
      const err = { code: 'E_GENRE', message: `玩法基因「${plan.genre}」的内容生成器尚未安装；可用基因：${Object.keys(builders).filter((k) => builders[k]).join(', ')}` };
      run.finish('fail', { error: err });
      return { ...receipt, ok: false, error: err, delivery: deliveryOf('fail', [err]) };
    }

    const native = (plan.engine === 'cocos' && plan.runtime === 'cocos-native') || plan.engine === 'godot';
    content = native ? buildNativeContent({plan,spec,genre:plan.genre}) : buildContent(plan,builder);
    if (plan.engine === 'html' && spec) {
      receipt.mapping = compileLevels(content,spec);
      if(plan.original)receipt.original=await verifyOriginal(content,plan.original.probes);
      plan.reason.unmapped = receipt.mapping.unmapped;
      plan.reason.pendingSources = (spec.sources || []).filter(s=>['failed','harness-required'].includes(s.status)).map(s=>s.srcId);
    }
    Object.assign(receipt, {
      ok: true, dir: target, title: content.title, genre: plan.genre, genreName: plan.meta.name,
      theme: plan.theme.id, themeName: plan.theme.name, levels: content.levels.length,
      orientation: content.orientation, seed: plan.seed, plan: plan.reason,
    });

    if (plan.engine === 'cocos') {
      let written;
      if (native) written = writeNativeProject({ dir: target, content, plan, ruleId: plan.genre, spec });
      else { written = writeCocosProject({ dir: target, content, plan, ruleId: plan.genre }); fs.mkdirSync(path.join(target, 'delivery'), { recursive: true }); }
      syncCocosTools(target);
      receipt.creator = '3.8.8';
      receipt.runtime = native ? 'cocos-native' : 'cocos-bridge';
      receipt.designResolution = { width: written.W, height: written.H };
      receipt.webBuild = 'build/web-mobile/index.html';
      receipt.files = countFiles(target);

      if (spec) { receipt.specArtifacts = writeSpecArtifacts(target, spec); }
      // 边界契约：让人和 Agent 都清楚哪些能改、哪些会被覆盖
      receipt.contract = writeAgentContract(target, { content, spec, runtime: native ? 'cocos-native' : 'cocos-bridge', engine: 'cocos', runId: run.id });

      let cocosReport = null;
      if (check) {
        const report = await checkCocos(target, { run, build: true, browser, level: Math.min(3, content.levels.length) });
        cocosReport = report;
        receipt.checks = summarizeChecks(report);
        receipt.delivery = report.delivery;
        receipt.ok = report.ok;
        if (fs.existsSync(reportPathOf(run))) fs.copyFileSync(reportPathOf(run), path.join(target, 'cocos-check.json'));
        report.stats = { ...(report.stats || {}) };
        fs.writeFileSync(path.join(target, 'cocos-check.json'), JSON.stringify(report, null, 2) + '\n');
      } else {
        const built = await buildCocos(target, { run });
        receipt.build = { ok: built.ok, code: built.code, ms: built.ms, creatorCodes: built.creatorCodes, log: run.rel(built.logPath), completeness: { complete: built.completeness.complete, missing: built.completeness.missing } };
        if (built.ok) receipt.build.published = publishCocosBuild(run, built);
        receipt.delivery = built.ok ? deliveryOf('incomplete', [], ['browser', 'sim']) : deliveryOf('fail', [{ code: 'E_BUILD', message: 'Cocos 构建失败' }]);
        receipt.ok = built.ok;
      }
      if (spec) receipt.traceability = writeTraceabilityEvidence(target, spec, cocosReport, run.id);
      receipt.production = writeStudio(target, content, plan, 'cocos', receipt.checks, run);
      writeManifest(target, buildManifest(target, { spec, runId: run.id }));
      receipt.manifest = { file: 'delivery/generation-manifest.json' };
      return finishForge(run, receipt, receipt.ok, [], receipt.delivery);
    }

    if (plan.engine === 'godot') {
      // ---------- Godot 4.8 原生工程（GDScript） ----------
      const written = writeGodotProject({ dir: target, content, plan, spec, runId: run.id });
      receipt.runtime = 'godot-gdscript';
      receipt.godot = '4.8';
      receipt.designResolution = { width: written.W, height: written.H };
      receipt.files = countFiles(target);
      if (spec) receipt.specArtifacts = writeSpecArtifacts(target, spec);
      receipt.contract = writeAgentContract(target, { content, spec, runtime: 'godot-gdscript', engine: 'godot', runId: run.id });

      let godotReport = null;
      if (check) {
        const report = await checkGodot(target, { run, browser });
        godotReport = report;
        receipt.checks = summarizeChecks(report);
        receipt.delivery = report.delivery;
        receipt.ok = report.ok;
        fs.writeFileSync(path.join(target, 'godot-check.json'), JSON.stringify(report, null, 2) + '\n');
      } else {
        const built = await buildGodot(target, { run });
        receipt.build = { ok: built.ok, code: built.code, ms: built.ms, godot: built.godot || null, log: built.logPath ? run.rel(built.logPath) : null, web: built.web ? { ok: built.web.ok, ms: built.web.ms, files: built.web.files, bytes: built.web.bytes, outDir: 'build/web', envMissing: built.web.envMissing || null } : null };
        receipt.delivery = built.ok ? deliveryOf('incomplete', [], ['check']) : deliveryOf('fail', [{ code: 'E_BUILD', message: built.envMissing ? '未找到 Godot 4.8（' + built.envMissing + '）' : 'Godot 工程加载校验失败' }]);
        receipt.ok = built.ok;
      }
      if (spec) receipt.traceability = writeTraceabilityEvidence(target, spec, godotReport, run.id);
      receipt.production = writeStudio(target, content, plan, 'godot', receipt.checks, run);
      writeManifest(target, buildManifest(target, { spec, runId: run.id }));
      receipt.manifest = { file: 'delivery/generation-manifest.json' };
      return finishForge(run, receipt, receipt.ok, receipt.delivery.failures || [], receipt.delivery);
    }

    /* ---------------- HTML5 ---------------- */
    const written = writeProject({ dir: target, content, plan, ruleId: plan.genre });
    receipt.files = countFiles(target);
    receipt.singleFile = null;
    if (spec) receipt.specArtifacts = writeSpecArtifacts(target, spec);

    if (check) {
      const stagedReport = path.join(run.root, 'check-report.json');
      const stagedDist = path.join(run.staging, 'dist');
      const args = ['--project', target, '--run-id', run.id, '--out', stagedDist, '--json', stagedReport];
      if (!browser) args.push('--no-browser');
      const chk = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'check.mjs'), ...args], { cwd: target, timeout: 600000, logFile: path.join(run.logDir, 'check.log') });
      let report = null;
      try { report = JSON.parse(fs.readFileSync(stagedReport, 'utf8')); } catch (e) { report = null; }
      if (!report || report.runId !== run.id || chk.code !== report.exitCode) {
        const err = { code: 'E_CHECK_NO_REPORT', message: '本次自检没有产出报告（exit ' + chk.code + '）：' + ((chk.stderr || chk.stdout) || '').slice(-800) };
        receipt.ok = false; receipt.error = err;
        receipt.delivery = deliveryOf('fail', [err]);
        return finishForge(run, receipt, false, [err], receipt.delivery);
      }
      receipt.checks = summarizeChecks(report);
      receipt.delivery = report.delivery;
      receipt.ok = report.ok;
      receipt.traceability = writeTraceabilityEvidence(target,spec,report,run.id);
      const built = report.stats && report.stats.singlefile && report.stats.singlefile.file
        ? { file: path.join(stagedDist, path.basename(report.stats.singlefile.file)), bytes: report.stats.singlefile.bytes }
        : null;
      if (report.delivery.status !== 'fail' && built && fs.existsSync(built.file)) {
        receipt.stats = { singlefile: report.stats.singlefile, sim: report.stats.sim && { wins: report.stats.sim.wins, total: report.stats.sim.total }, browser: report.stats.browser };
        receipt.singleFile = publishHtml(run, built, stagedReport,report).path;
        receipt.singleFileKB = report.stats.singlefile.kb;
      } else if (built) {
        receipt.singleFile = path.relative(target, built.file);
        receipt.singleFileKB = report.stats.singlefile.kb;
      }
      receipt.missingArtifacts = report.delivery.missing;
    } else {
      const stagedDist = path.join(run.staging, 'dist');
      const b = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'build-single.mjs'), '--project', target, '--out', stagedDist, '--json'], { cwd: target, timeout: 180000, logFile: path.join(run.logDir, 'build.log') });
      let parsed = null;
      try { parsed = JSON.parse((b.stdout.match(/\{[\s\S]*\}\s*$/) || [''])[0]); } catch (e) { parsed = null; }
      if (!parsed || !parsed.ok) {
        const err = { code: 'E_BUILD', message: '单文件构建失败：' + ((b.stderr || b.stdout) || '').slice(-900) };
        receipt.ok = false; receipt.error = err; receipt.delivery = deliveryOf('fail', [err]);
        return finishForge(run, receipt, false, [err], receipt.delivery);
      }
      const published = run.publish([{ from: parsed.file, to: path.join(target, 'dist', path.basename(parsed.file)), type: 'file' }]);
      receipt.singleFile = published[0].path;
      receipt.singleFileKB = parsed.kb;
      receipt.build = { ok: true, file: receipt.singleFile, kb: parsed.kb, bytes: parsed.bytes };
      receipt.delivery = deliveryOf('incomplete', [], ['check']);
    }
    receipt.production = writeStudio(target, content, plan, 'html', receipt.checks, run);
    receipt.contract = writeAgentContract(target, { content, spec, runtime: 'html', engine: 'html', runId: run.id });
    writeManifest(target, buildManifest(target, { spec, runId: run.id }));
    receipt.manifest = { file: 'delivery/generation-manifest.json' };
    return finishForge(run, receipt, receipt.ok, receipt.delivery.failures || [], receipt.delivery);
  } catch (e) {
    const rec = errorReceipt(e, { engine: run.engine, runId: run.id, runDir: run.rel(run.root), startedAt: run.startedAt });
    run.finish('fail', rec);
    return { ...receipt, ...rec };
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

function ENGINE_DIR() { return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); }
function reportPathOf(run) { return path.join(run.root, 'cocos-check.json'); }

function sourcesTextOf(sources) {
  if (!sources || !sources.items) return '';
  return sources.items.map((it) => (it.extraction && it.extraction.blocks ? it.extraction.blocks.map((b) => b.text).join('\n') : '')).join('\n');
}


function finishForge(run, receipt, ok, failures, delivery) {
  receipt.delivery = delivery || deliveryOf('incomplete');
  receipt.runId = run.id;
  receipt.runDir = run.rel(run.root);
  receipt.replaced = run.replaced;
  const status = ok ? (receipt.delivery.status === 'incomplete' ? 'incomplete' : 'pass') : 'fail';
  const record = run.finish(status, {
    receipt: { ok: receipt.ok, engine: receipt.engine, title: receipt.title, delivery: receipt.delivery, singleFile: receipt.singleFile, checks: receipt.checks && receipt.checks.checks },
    failures: failures || [],
  });
  receipt.run = { id: record.runId, dir: record.dir, root: receipt.runDir, status: record.status, startedAt: run.startedAt, endedAt: record.endedAt };
  try { fs.writeFileSync(path.join(run.root, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n'); } catch (e) { /* ignore */ }
  return receipt;
}

function writeTraceabilityEvidence(target, spec, report, runId) {
  try {
    if (!spec) return null;
    const checkByName = Object.fromEntries(((report && report.checks) || []).map((c) => [c.name, c]));
    const kindToCheck = { sim: 'sim', browser: 'browser', build: 'build', spec: 'data', perf: 'browser', manual: 'manual' };
    const evidence = {};
    for (const t of spec.tests || []) {
      const cn = spec.runtime==='html' && t.kind==='build' ? 'singlefile' : kindToCheck[t.kind] || 'browser';
      const req = spec.requirements.find(r=>r.id===t.requirementId);
      // A generic run cannot verify a custom requirement from a designer.
      const external = req?.custom || req?.source?.locator?.kind === 'table-row' || req?.id?.startsWith('R-');
      const c = external || t.kind==='manual' ? null : checkByName[cn];
      evidence[t.id] = c ? { status: c.status, check: c.name, runId, evidence: c.msg || 'measured' } : { status: 'unevaluated', check: null, runId };
    }
    const doc = buildTraceability(spec, { runId, evidence });
    doc.evidenceSummary = { delivery: report && report.delivery, checks: ((report && report.checks) || []).map((c) => ({ name: c.name, status: c.status })) };
    fs.writeFileSync(path.join(target, 'design', 'traceability.json'), JSON.stringify(doc, null, 2) + '\n');
    return { file: 'design/traceability.json', rows: doc.rows.length, mapped: Object.values(evidence).filter((e) => e.status === 'pass').length };
  } catch (e) { return { error: String(e && e.message || e) }; }
}

function writeStudio(target, content, plan, engine, checks, run) {
  try {
    const r = writeProduction({ dir: target, content, plan, engine, checks, runId: run && run.id });
    return { dir: r.dir, files: r.files.length, gates: r.quality.gates.map((g) => ({ id: g.id, name: g.name, status: g.status })) };
  } catch (e) {
    return { error: String(e && e.message || e) };
  }
}

function countFiles(root) {
  let n = 0;
  const walk = (d) => {
    for (const f of fs.readdirSync(d)) {
      if (['node_modules', 'library', 'temp', 'build', 'local', 'profiles', 'dist', 'shots', 'delivery'].includes(f)) continue;
      const abs = path.join(d, f);
      if (fs.statSync(abs).isDirectory()) walk(abs);
      else n++;
    }
  };
  walk(root);
  return n;
}

export function projectEngine(dir) {
  try {
    const g = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
    return g.engine || 'html';
  } catch (e) { return 'html'; }
}
export function projectRuntime(dir) {
  try {
    const g = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
    return g.runtime || (g.engine === 'cocos' ? 'cocos-bridge' : g.engine === 'godot' ? 'godot-gdscript' : 'html');
  } catch (e) { return null; }
}

/* ------------------------------------------------------------------ build */
export async function rebuild(dir) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const engine = projectEngine(target);
  const run = new Run({ dir: target, command: 'build', engine });
  try {
    if (engine === 'cocos') {
      syncCocosTools(target);
      const built = await buildCocos(target, { run });
      const published = built.ok ? publishCocosBuild(run, built) : null;
      const delivery = built.ok ? deliveryOf('incomplete', [], ['check']) : deliveryOf('fail', [{ code: 'E_BUILD', message: 'Cocos 构建失败', log: run.rel(built.logPath) }]);
      const rec = run.finish(built.ok ? 'incomplete' : 'fail', { build: { ok: built.ok, code: built.code, creatorCodes: built.creatorCodes, log: run.rel(built.logPath) } });
      return {
        ok: built.ok, engine: 'cocos', runId: run.id, runDir: run.rel(run.root), delivery,
        build: { ok: built.ok, code: built.code, ms: built.ms, creatorCodes: built.creatorCodes, published, log: run.rel(built.logPath), completeness: { complete: built.completeness.complete, missing: built.completeness.missing } },
        replaced: run.replaced, error: built.ok ? null : { code: 'E_BUILD', message: 'Cocos 构建失败（本次运行失败；旧产物业已归档，可在 delivery/archive 回退）' },
        run: { id: rec.runId, status: rec.status },
      };
    }
    if (engine === 'godot') {
      const built = await buildGodot(target, { run });
      const delivery = built.ok ? deliveryOf('incomplete', [], ['check']) : deliveryOf('fail', [{ code: built.envMissing ? 'E_ENV' : 'E_BUILD', message: built.envMissing ? '未找到 Godot 4.8（' + built.envMissing + '）' : 'Godot headless 加载校验失败' }]);
      const rec = run.finish(built.ok ? 'incomplete' : 'fail', { build: { ok: built.ok, code: built.code, ms: built.ms, godot: built.godot || null } });
      return {
        ok: built.ok, engine: 'godot', runId: run.id, runDir: run.rel(run.root), delivery,
        build: { ok: built.ok, code: built.code, ms: built.ms, godot: built.godot || null, log: built.logPath ? run.rel(built.logPath) : null, web: built.web ? { ok: built.web.ok, ms: built.web.ms, files: built.web.files, bytes: built.web.bytes, outDir: 'build/web', envMissing: built.web.envMissing || null } : null, note: 'Godot 工程免构建；此步骤为 headless 加载校验 + Web 导出（build/web，供工作台预览）' },
        replaced: run.replaced, error: built.ok ? null : { code: 'E_BUILD', message: 'Godot 工程加载校验失败（详见 build.log）' },
        run: { id: rec.runId, status: rec.status },
      };
    }
    const stagedDist = path.join(run.staging, 'dist');
    const b = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'build-single.mjs'), '--project', target, '--out', stagedDist, '--json'], { cwd: target, timeout: 180000, logFile: path.join(run.logDir, 'build.log') });
    let parsed = null;
    try { parsed = JSON.parse((b.stdout.match(/\{[\s\S]*\}\s*$/) || [''])[0]); } catch (e) { parsed = null; }
    if (!parsed || !parsed.ok) {
      const rec = run.finish('fail', { error: { code: 'E_BUILD', message: '单文件构建失败' }, log: run.rel(b.logFile || '') });
      return { ok: false, engine: 'html', runId: run.id, runDir: run.rel(run.root), delivery: deliveryOf('fail', [{ code: 'E_BUILD', message: '单文件构建失败' }]), error: { code: 'E_BUILD', message: '单文件构建失败：' + ((b.stderr || b.stdout) || '').slice(-900) }, log: run.rel(b.logFile || '') };
    }
    const published = run.publish([{ from: parsed.file, to: path.join(target, 'dist', path.basename(parsed.file)), type: 'file' }]);
    const rec = run.finish('incomplete', { build: { ok: true, file: parsed.file, kb: parsed.kb } });
    return {
      ok: true, engine: 'html', runId: run.id, runDir: run.rel(run.root),
      delivery: deliveryOf('incomplete', [], ['check']),
      build: { ok: true, file: published[0].path, kb: parsed.kb, bytes: parsed.bytes, sha256: parsed.sha256 },
      replaced: run.replaced, run: { id: rec.runId, status: rec.status },
    };
  } catch (e) {
    const result = errorReceipt(e); run.finish('fail',result);
    return {...result,runId:run.id,runDir:run.rel(run.root)};
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ check */
export async function checkProject(dir, opts = {}) {
  return checkLocked(dir,opts.browser !== false,false);
}

async function checkLocked(dir,browser,alreadyLocked) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  let lock;
  try { if (!alreadyLocked) lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const engine = projectEngine(target);
  const runtime = projectRuntime(target);
  const run = new Run({ dir: target, command: 'check', engine });
  try {
    let report = null;
    if (engine === 'cocos') {
      syncCocosTools(target);
      report = await checkCocos(target, { run, build: true, browser });
      const out = path.join(run.root, 'cocos-check.json');
      fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
      // 发布本次报告（旧报告归档）
      run.publish([{ from: out, to: path.join(target, 'cocos-check.json'), type: 'file' }]);
    } else if (engine === 'godot') {
      report = await checkGodot(target, { run, browser });
      const out = path.join(run.root, 'godot-check.json');
      fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
      if (report.delivery.status !== 'fail') run.publish([{ from: out, to: path.join(target, 'godot-check.json'), type: 'file' }]);
      else fs.copyFileSync(out, path.join(target, 'godot-check.json'));
    } else {
      const stagedReport = path.join(run.root, 'check-report.json');
      const stagedDist = path.join(run.staging, 'dist');
      const args = ['--project', target, '--run-id', run.id, '--out', stagedDist, '--json', stagedReport];
      if (!browser) args.push('--no-browser');
      const chk = await runProcess(process.execPath, [path.join(ENGINE_DIR(), 'tools', 'check.mjs'), ...args], { cwd: target, timeout: 600000, logFile: path.join(run.logDir, 'check.log') });
      try { report = JSON.parse(fs.readFileSync(stagedReport, 'utf8')); } catch (e) { report = null; }
      if (!report || report.runId !== run.id || chk.code !== report.exitCode) {
        const rec = run.finish('fail', { error: { code: 'E_CHECK_NO_REPORT', message: '自检没有产出报告（exit ' + chk.code + '）' } });
        return { ...errorReceipt({ code: 'E_CHECK_NO_REPORT', message: '自检没有产出报告（exit ' + chk.code + '）：' + ((chk.stderr || chk.stdout) || '').slice(-800) }), runId: run.id, runDir: run.rel(run.root), run: { id: rec.runId, status: rec.status } };
      }
      if (report.delivery.status !== 'fail') {
        const file = path.join(stagedDist,path.basename(report.stats.singlefile.file));
        publishHtml(run,{file},stagedReport,report);
      }
    }
    // 有规格时把本次运行证据写回 traceability（需求 → 来源 → 测试 → 证据）
    let traceability = null;
    try {
      const specFile = path.join(target, 'design', 'game-spec.json');
      if (fs.existsSync(specFile) && report) {
        const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
        traceability = writeTraceabilityEvidence(target,spec,report,run.id);
      }
    } catch (e) { traceability = { error: String(e && e.message || e) }; }

    // 只更新验收证据与自动门禁文件（不重写 18 份设计文档）
    let quality = null, acceptance = null;
    try {
      const { content } = await loadProjectContent(target);
      acceptance = writeAcceptanceEvidence({ dir: target, content, engine, runtime, checks: report, runId: run.id, runDir: run.rel(run.root) });
      quality = acceptance.quality;
    } catch (e) { acceptance = { error: String(e && e.message || e) }; }
    const status = report && report.delivery ? report.delivery.status : 'fail';
    const rec = run.finish(status === 'pass' ? 'pass' : status === 'incomplete' ? 'incomplete' : 'fail', { report: { ok: report && report.ok, delivery: report && report.delivery }, acceptance: acceptance && acceptance.files });
    return {
      ok: !!(report && report.ok), engine, runtime, runId: run.id, runDir: run.rel(run.root),
      delivery: (report && report.delivery) || deliveryOf('fail', [{ code: 'E_CHECK', message: '自检失败' }]),
      report, quality, acceptance, traceability, production: acceptance && acceptance.production || null,
      replaced: run.replaced, run: { id: rec.runId, status: rec.status },
      latest: readLatestRun(target),
    };
  } catch (e) {
    const result = errorReceipt(e); run.finish('fail',result);
    return {...result,runId:run.id,runDir:run.rel(run.root)};
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ update */
/**
 * 增量更新：用（可能修改过的）规格重新生成，只应用差异；用户手改保留、冲突输出候选。
 * - 默认从 <dir>/design/game-spec.json 读规格；可传 specPath 指向外部新规格
 * - preview=true 只出差异预览，不落盘
 * - check=true 更新后跑本次自检（构建 + 冒烟 + 逐关仿真）
 */
export async function updateProject({ dir, specPath = '', sourcePath='', sourceText, previousSource, preview = false, check = true, browser = true }) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  const runtime = projectRuntime(target);
  const engine = projectEngine(target);
  if (!['html','cocos-native'].includes(runtime)) {
    return errorReceipt(Object.assign(new Error('增量更新支持自研 JS 和 cocos-native 工程（实际：' + (runtime || engine) + '）'), { code: 'E_RUNTIME' }));
  }
  const specFile = specPath ? path.resolve(specPath) : path.join(target, 'design', 'game-spec.json');
  if (!fs.existsSync(specFile)) return errorReceipt(Object.assign(new Error('缺少规格文件：' + specFile), { code: 'E_NO_SPEC' }));
  let lock, scratch, run, receipt;
  try {
    if (!preview) lock = acquireLock(target);
    let newSpec = loadSpec(specFile);
    if (newSpec.kind==='xiaobao.levels.v1') {
      const base = loadSpec(path.join(target,'design/game-spec.json'));
      const previous = readManifest(target);
      if (specHash(base)!==previous?.specHash) throw Object.assign(new Error('工作区规格已修改，请先应用手工规格，再重新载入编辑器'),{code:'E_LEVEL_PATCH'});
      newSpec = applyLevelPatch(base,readContentSnapshot(target),newSpec,previous.contentSnapshot);
    }
    if(sourcePath || sourceText!==undefined) {
      if(previousSource!==undefined&&newSpec.gameplay?.original?.source!==previousSource)throw Object.assign(new Error('规则已在其他会话修改，请重新预览'),{code:'E_UPDATE_CONFLICT'});
      if(newSpec.gameplay?.genre!=='original')throw Object.assign(new Error('规则源码更新只适用于原创程序工程'),{code:'E_RUNTIME'});
      newSpec.gameplay.original.source=sourceText??fs.readFileSync(path.resolve(sourcePath),'utf8');
    }
    const v = validateSpec(newSpec);
    if (!v.ok) return {ok:false,delivery:deliveryOf('fail',v.errors),error:{code:'E_SPEC_INVALID',message:'规格校验失败',issues:v.errors}};
    const prev = readManifest(target);
    if (!prev) throw Object.assign(new Error('工程没有 generation-manifest.json，无法增量更新'), {code:'E_NO_MANIFEST'});
    const plan = planFromSpec(newSpec);
    requireSupport(plan);
    const meta = JSON.parse(fs.readFileSync(path.join(target,'game.json'),'utf8'));
    if (plan.runtime !== runtime || plan.genre !== meta.genre) throw Object.assign(new Error('更换运行时或玩法需要另建工程'),{code:'E_MIGRATION'});
    if (preview) scratch = fs.mkdtempSync(path.join(os.tmpdir(),'xiaobao-preview-'));
    run = new Run({dir:scratch || target,command:'update',engine});
    receipt = receiptBase(run,'update');
    const stagedDir = path.join(run.staging,'project');
    let content;
    if (runtime === 'html') {
      content = plan.original?buildOriginal(plan):buildContent(plan,(await loadGenreBuilders())[plan.genre]);
      receipt.mapping = compileLevels(content,newSpec);
      if(plan.original)receipt.original=await verifyOriginal(content,plan.original.probes);
      plan.reason.unmapped = receipt.mapping.unmapped;
      plan.reason.pendingSources = (newSpec.sources || []).filter(s=>['failed','harness-required'].includes(s.status)).map(s=>s.srcId);
      writeProject({dir:stagedDir,content,plan,ruleId:plan.genre});
      const gamePath = path.join(stagedDir,'game.json');
      const game = JSON.parse(fs.readFileSync(gamePath,'utf8'));
      game.createdAt = meta.createdAt;
      fs.writeFileSync(gamePath,JSON.stringify(game,null,2)+'\n');
    } else {
      content = buildNativeContent({plan,spec:newSpec,genre:plan.genre});
      writeNativeProject({dir:stagedDir,content,plan,ruleId:plan.genre,spec:newSpec});
      syncCocosTools(stagedDir);
    }
    writeSpecArtifacts(stagedDir,newSpec);
    const p = planUpdate({dir:target,stagedDir,newSpec,runId:run.id});
    const previewText = renderPlan(p);
    const previewFile = path.join(run.root, 'update-preview.md');
    fs.writeFileSync(previewFile, previewText);
    receipt.runId = run.id; receipt.runDir = run.rel(run.root);
    receipt.diff = { specChanged: p.specChanged, entries: p.entries.reduce((m, e) => ((m[e.action] = (m[e.action] || 0) + 1), m), {}), preview: run.rel(previewFile) };
    receipt.contentFields = p.mergedContent ? p.mergedContent.fields.map((f) => f.path) : [];
    receipt.conflicts = p.conflicts;
    if (preview) {
      delete receipt.diff.preview;
      const rec = run.finish('pass', { preview: receipt.diff });
      return { ...receipt, runDir:null, dir:target, ok: true, preview: receipt.diff, previewText, conflicts: p.conflicts, delivery: deliveryOf('incomplete', [], ['check']), run: { id: rec.runId, status: rec.status } };
    }
    const applied = applyUpdate({ dir: target, stagedDir, plan: p, run });
    if (applied.conflicts.length) {
      const error = {code:'E_UPDATE_CONFLICT',message:'已输出候选，原工程与生成基线保持不变'};
      run.finish('fail',{error,conflicts:applied.conflicts});
      return {...receipt,...applied,ok:false,error,delivery:deliveryOf('fail',[error])};
    }
    receipt.updated = applied.updated; receipt.added = applied.added; receipt.keptUser = applied.keptUser;
    receipt.candidates = applied.candidates; receipt.conflicts = applied.conflicts;
    receipt.manifest = applied.manifest;
    receipt.specHash = { before: prev.specHash, after: specHash(newSpec) };
    // 设计文档与门禁：整包刷新（含候选保护）
    receipt.production = writeStudio(target,p.mergedContent?.content || content,plan,engine,null,run);
    if (check) {
      const chk = await checkLocked(target,browser,true);
      receipt.checks = chk.report ? summarizeChecks(chk.report) : null;
      receipt.delivery = chk.delivery;
      receipt.ok = chk.ok;
      receipt.checkRun = { runId: chk.runId, runDir: chk.runDir };
      const rec = run.finish(chk.delivery.status === 'fail' ? 'fail' : chk.delivery.status === 'incomplete' ? 'incomplete' : 'pass', { update: { updated: receipt.updated.length, conflicts: receipt.conflicts.length }, checkRun: chk.runId });
      return { ...receipt, run: { id: rec.runId, status: rec.status } };
    }
    const rec = run.finish('incomplete', { update: { updated: receipt.updated.length, conflicts: receipt.conflicts.length } });
    receipt.delivery = deliveryOf('incomplete', [], ['check']);
    receipt.ok = true;
    return { ...receipt, run: { id: rec.runId, status: rec.status } };
  } catch (e) {
    const rec = errorReceipt(e,run ? {runId:run.id,runDir:run.rel(run.root)} : {});
    run?.finish('fail',rec);
    return {...receipt,...rec};
  } finally {
    lock?.release();
    if (scratch) fs.rmSync(scratch,{recursive:true,force:true});
  }
}

/* ------------------------------------------------------------------ docs */
export async function docsProject(dir) {
  const target = path.resolve(dir);
  if (!isDir(target)) return errorReceipt(Object.assign(new Error('目录不存在：' + target), { code: 'E_NO_DIR' }));
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const run = new Run({ dir: target, command: 'docs', engine: projectEngine(target) });
  try {
    const { content, engine } = await loadProjectContent(target);
    const runtime = projectRuntime(target);
    let checks = null;
    try { checks = JSON.parse(fs.readFileSync(path.join(target, engine === 'cocos' ? 'cocos-check.json' : engine === 'godot' ? 'godot-check.json' : 'check-report.json'), 'utf8')); } catch (e) { /* 还没跑过自检 */ }
    const r = writeProduction({ dir: target, content, plan: { reason: { engine, runtime } }, engine, checks, runId: run.id, detectManualEdits: true });
    const rec = run.finish('pass', { production: { files: r.files.length, preserved: r.preserved.length, candidates: r.candidates.length } });
    return {
      ok: true, dir: target, engine, runtime, runId: run.id, runDir: run.rel(run.root),
      delivery: deliveryOf('incomplete', [], checks ? [] : ['check']),
      production: { dir: r.dir, files: r.files.length, candidateDir: r.candidateDir, preserved: r.preserved, candidates: r.candidates },
      quality: { fingerprint: r.quality.fingerprint, gates: r.quality.gates, contrast: r.quality.contrast, lowContrast: r.quality.lowContrast },
      run: { id: rec.runId, status: rec.status },
    };
  } catch (e) {
    const result = errorReceipt(e); run.finish('fail',result);
    return {...result,runId:run.id,runDir:run.rel(run.root)};
  } finally {
    try { lock && lock.release(); } catch (e) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ 资料 / 规格 */
export async function importProjectSources({ dir, files = [], brief = '', notes = '' }) {
  const target = path.resolve(dir || '.');
  if (!files.length && !brief && !notes) return errorReceipt(Object.assign(new Error('没有可导入的资料：给 files / brief / notes'), { code: 'E_ARG' }));
  fs.mkdirSync(target, { recursive: true });
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const run = new Run({ dir: target, command: 'import', engine: 'html' });
  try {
    const sources = importSources({ dir: target, files, brief, notes, runId: run.id });
    const rec = run.finish('pass', { sources: { file: 'design/sources.json', count: sources.items.length, files: sources.items.map((i) => ({ id: i.id, status: i.extraction.status })) } });
    return {
      ok: true, runId: run.id, runDir: run.rel(run.root), dir: target,
      sources: { file: 'design/sources.json', count: sources.items.length, items: sources.items.map((i) => ({ id: i.id, kind: i.kind, title: i.title, status: i.extraction.status, bytes: i.bytes, sha256: i.sha256, locators: i.extraction.locators })) },
      warnings: sources.warnings, delivery: deliveryOf('incomplete', [], ['spec']),
      run: { id: rec.runId, status: rec.status },
    };
  } catch (e) { const rec = errorReceipt(e); run.finish('fail',rec); return { ...rec, runId: run.id, runDir: run.rel(run.root) }; }
  finally { try { lock && lock.release(); } catch (e) { /* ignore */ } }
}

export async function buildSpec({ dir, brief = '', files = [], engine, runtime, orientation, levels, genre, theme, seed, title, program, fromSources = true }) {
  const target = path.resolve(dir || '.');
  fs.mkdirSync(target, { recursive: true });
  let lock;
  try { lock = acquireLock(target); } catch (e) { return errorReceipt(e); }
  const run = new Run({ dir: target, command: 'plan', engine: engine === 'cocos' ? 'cocos' : 'html' });
  try {
    let sources = null;
    if (fromSources && !files.length) {
      const sf = path.join(target, 'design', 'sources.json');
      if (fs.existsSync(sf)) { try { sources = JSON.parse(fs.readFileSync(sf, 'utf8')); } catch (e) { sources = null; } }
    }
    if (!sources && (files.length || brief || program)) sources = importSources({ dir: target, files, brief:brief||(!files.length&&program?.goal)||'', notes: '', runId: run.id });
    if (!sources) throw new Error('缺少资料或简介');
    if (sources.warnings?.length || sources.summary?.failed?.length) throw new Error('资料未成功导入，请查看 design/sources.json');
    if (brief && sources.brief !== brief) {
      const existing = sources.items.find(i=>i.kind==='brief');
      const {createHash} = await import('node:crypto');
      const item = {id:existing?.id || 'SRC-BRIEF',kind:'brief',title:'一句话需求',path:null,bytes:Buffer.byteLength(brief),sha256:createHash('sha256').update(brief).digest('hex'),extraction:{status:'ok',blocks:[{locator:{kind:'user-input',field:'brief'},text:brief}]}};
      sources = {...sources,brief,items:[item,...sources.items.filter(i=>i!==existing)]};
    }
    const {spec, plan, validation} = sourcePlan(sources,brief,{genre,theme,levels,title,seed,engine,runtime,orientation,program});
    const written = validation.ok ? writeSpecArtifacts(target,spec,{alsoSpec:true}) : null;
    const rec = run.finish(validation.ok ? 'pass' : 'fail', { spec: { gameId: spec.gameId, errors: validation.errors.length } });
    return {
      ok: validation.ok, runId: run.id, runDir: run.rel(run.root), dir: target, plan: plan.reason,
      spec: { gameId: spec.gameId, schemaVersion: spec.schemaVersion, title: spec.title, runtime: spec.runtime, orientation: spec.orientation, levels: spec.levels.table.length },
      validation, artifacts: written, delivery: deliveryOf(validation.ok ? 'incomplete' : 'fail', validation.errors, ['forge']),
      run: { id: rec.runId, status: rec.status },
    };
  } catch (e) { const rec = errorReceipt(e); run.finish('fail',rec); return { ...rec, runId: run.id, runDir: run.rel(run.root) }; }
  finally { try { lock && lock.release(); } catch (e) { /* ignore */ } }
}

export async function validateSpecFile(file) {
  if (!file) return errorReceipt(Object.assign(new Error('缺少 spec 路径'), { code: 'E_ARG' }));
  try {
    const spec = loadSpec(path.resolve(file));
    const v = validateSpec(spec);
    return { ok: v.ok, file: path.resolve(file), gameId: spec.gameId, schemaVersion: spec.schemaVersion, errors: v.errors, warnings: v.warnings, summary: v.summary, delivery: deliveryOf(v.ok ? 'incomplete' : 'fail', v.errors, v.ok ? ['forge'] : []) };
  } catch (e) { return errorReceipt(e); }
}

/* ------------------------------------------------------------------ 工具 */
export function listGenres() {
  return Object.values(GENRE_META).map((g) => ({
    id: g.id, name: g.name, orientation: g.orientation, defaultLevels: g.defaultLevels,
    summary: g.summary, keywords: g.tags, dimension: g.dimension || '2d', renderer: g.renderer || 'canvas2d',
    htmlOnly: !!g.htmlOnly, native: g.htmlOnly ? false : g.native !== false,
  }));
}

export function previewHtml(content) {
  return { html: renderHtml(content.theme, content.title, content.subtitle), css: renderCss(content.theme) };
}
