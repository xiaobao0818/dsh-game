/**
 * dsh-xiaobao-game-engine —— 小宝游戏引擎 Host 插件
 *
 * 设计：插件本体只做「工具面 + 随包 skill」的稳定外壳；真正的生成引擎在
 * engine/ 下，每次调用以独立子进程运行（node engine/forge.mjs ...）。
 * 这样改引擎不需要重启 DSH，也不会把长任务压进 Host 事件循环。
 *
 * 工具：
 *   game_genres  列出内置玩法基因
 *   game_plan    解析一句话描述 → 题材/基因/标题/关卡数（不落盘）
 *   game_forge   一句话 → 完整工程 + 单文件 + 自检（核心工具）
 *   game_build   重新构建单文件
 *   game_check   数据/无头仿真/单文件/浏览器自检
 *   game_docs    刷新 AI 工作室文档包 + 24 道门禁
 *   game_spec    资料 → 规格 → 增量更新
 *   game_preview 实时预览工作台（Agent 侧）：工程/选区/预览截图
 *   game_director 多智能体开发引导：5 角色评审 + 制作人综合 → 3–5 个下一步方案
 *   game_video   录制游戏演示视频（MP4/GIF/分镜）+ 多模态 AI 审片
 *   game_ai_edit AI 直接修改：精确替换 → 自动验收 → 失败回滚
 *
 * 另含：/xb-game 命令（给 Web 界面提供预览端口/评审/录制入口）与实时工作台
 * （预览服务 + 自动评审），实现见 engine/studio/。
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {withOriginal} from './engine/studio/original.mjs';
import { createHub } from './engine/studio/hub.mjs';

export const name = 'dsh-xiaobao-game-engine';
export const inject = ['tools'];

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = process.env.DSH_GAME_STUDIO_ENGINE || path.join(HERE, 'engine');
const CLI = path.join(ENGINE, 'forge.mjs');

const text = (s) => [{ type: 'text', text: String(s) }];
const outSchema = {};
const render = (_args, value) => text(JSON.stringify(value, null, 2));

function runEngine(argv, { timeout = 900000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...argv], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      cwd: path.dirname(ENGINE),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch (e) { /* ignore */ } resolve({ code: -1, out, err: err + '\n(timeout)' }); }, timeout);
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: -2, out, err: String(e && e.message || e) }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err }); });
  });
}

function parseJson(out) {
  const s = String(out || '');
  // 引擎/构建日志可能混在 stdout 前面且含 {；优先解析最后一个行首 JSON 对象
  let idx = s.lastIndexOf('\n{');
  while (idx >= 0) {
    try { return JSON.parse(s.slice(idx + 1).trim()); } catch (e) { /* try earlier */ }
    idx = s.lastIndexOf('\n{', idx - 1);
  }
  const start = s.indexOf('{');
  if (start < 0) return null;
  try { return JSON.parse(s.slice(start)); } catch (e) { return null; }
}

async function engineCall(argv, timeout) {
  const r = await runEngine(argv, { timeout });
  const data = parseJson(r.out);
  if (!data) {
    return { ok: false, error: (r.err || r.out || '引擎没有返回结果').slice(-2500) };
  }
  // 退出码 2 = 完成但有未评估的必验项（delivery.incomplete），不算失败
  if (r.code !== 0 && r.code !== 2 && data.ok !== false) data.ok = false;
  return lossless(data);
}

/** 工具输出必须是可无损 JSON 序列化的值（去掉 undefined/函数，非有限数字变 null） */
function lossless(v) {
  return JSON.parse(JSON.stringify(v, (k, x) => {
    if (typeof x === 'function' || typeof x === 'undefined') return undefined;
    if (typeof x === 'number' && !Number.isFinite(x)) return null;
    return x;
  }));
}

function compactForge(data) {
  if (!data || data.ok === false && data.error) return data;
  const isCocos = data.engine === 'cocos';
  const isGodot = data.engine === 'godot';
  const checks = data.checks ? {
    ok: data.checks.ok,
    sim: data.checks.stats?.sim,
    singlefile: data.checks.stats?.singlefile,
    build: data.checks.stats?.build,
    browser: isCocos ? data.checks.stats?.browser && { play: data.checks.stats.browser.play, result: data.checks.stats.browser.result } : data.checks.stats?.browser,
    quality: data.checks.quality ? {
      fingerprint: data.checks.quality.fingerprint,
      gates: (data.checks.quality.gates || []).map((g) => g.id + ':' + g.status),
      lowContrast: data.checks.quality.lowContrast,
    } : null,
    failures: (data.checks.failures || []).slice(0, 10),
    warnings: (data.checks.warnings || []).slice(0, 10),
  } : null;
  const out = {
    ok: data.ok,
    engine: data.engine || 'html',
    runtime: data.runtime || null,
    runId: data.runId || (data.run && data.run.id) || null,
    runDir: data.runDir || null,
    delivery: data.delivery || null,
    dir: data.dir,
    title: data.title,
    genre: data.genre,
    genreName: data.genreName,
    theme: data.theme,
    themeName: data.themeName,
    levels: data.levels,
    orientation: data.orientation,
    seed: data.seed,
    creator: data.creator ?? null,
    designResolution: data.designResolution ?? null,
    webBuild: data.webBuild ?? null,
    singleFile: data.singleFile ?? null,
    singleFileKB: data.singleFileKB ?? null,
    plan: data.plan,
    original:data.original, creation:data.creation,
    mapping:data.mapping, sourceWarnings:data.sourceWarnings,
    spec:data.spec,
    production: data.production || null,
    checks,
    traceability: data.traceability || null,
    warnings: data.warnings || [],
    error: data.error,
    nextSteps: data.ok ? (isGodot ? [
      '用 Godot 4.8 打开工程：' + data.dir + '（godot -e --path .）；直接运行：godot --path . --resolution ' + (data.designResolution ? data.designResolution.width + 'x' + data.designResolution.height : '设计分辨率'),
      '工作台预览：Web 导出已写到 ' + path.join(data.dir, 'build', 'web', 'index.html') + '（thread_support=false；如未导出可 game_build 重建；需 4.8 export templates）',
      '改玩法/数值：' + path.join(data.dir, 'content.json') + '、' + path.join(data.dir, 'scripts', 'rules', data.genre + '_rule.gd') + '、' + path.join(data.dir, 'scripts', 'views', data.genre + '_view.gd') + '，再跑 game_build / game_check',
      'headless 逐关仿真：godot --headless --path . --script tools/godot_sim.gd；截图与报告：' + path.join(data.dir, 'shots') + '、' + path.join(data.dir, 'godot-check.json'),
    ] : isCocos ? [
      '用 Cocos Creator 3.8.8 打开工程目录：' + data.dir,
      '构建 Web Mobile：cd ' + data.dir + ' && bash tools/build-web.sh（产物 build/web-mobile/index.html，可直接浏览器打开）',
      '改玩法/数值：' + path.join(data.dir, 'assets', 'scripts', 'game', 'content.ts') + ' 与 ' + path.join(data.dir, 'assets', 'scripts', 'game', 'rules', data.genre + '.ts') + '，再跑 game_build / game_check',
      '截图与冒烟明细：' + path.join(data.dir, 'shots') + '、' + path.join(data.dir, 'cocos-check.json'),
    ] : [
      '打开 ' + (data.singleFile ? path.join(data.dir, String(data.singleFile)) : path.join(data.dir, 'dist')) + ' 试玩（双击即玩）',
      '工作台「更多」可打开关卡编辑器，导出 JSON 后用 game_spec preview / update 应用',
      '要改玩法/数值：编辑 ' + path.join(data.dir, 'js', 'content.js') + ' 与 ' + path.join(data.dir, 'js', 'rules', data.genre + '.js') + '，再跑 game_build / game_check',
      '截图与自检明细：' + path.join(data.dir, 'shots') + '、' + path.join(data.dir, 'check-report.json'),
      '项目文档（一页纸/支柱/系统/关卡/经济/UX/无障碍/测试/发布…）：' + path.join(data.dir, 'production') + '（game_docs 可刷新）',
    ]) : ['根据 error/failures 修复后重试，或改用 game_plan 调整选型'],
  };
  return lossless(out);
}

const BRIEF_PARAM = {
  type: 'string',
  description: '一句话玩法描述（中文即可）：题材 + 玩法 + 规模/平台。例："做一个僵尸围山门的塔防，30关，手机横屏" / "海底钩爪打捞，24关竖屏"',
};

const PROGRAM_PARAM = {type:'string',description:'可选的 xiaobao.original.v1 独立玩法 JSON 绝对路径。已有程序时无需模型。'};
const DIR_PARAM = {
  type: 'string',
  description: '生成到的目录（绝对路径优先，建议在工作区内新建一个英文/拼音目录名）',
};

const SPEC_PARAM = {
  type: 'string',
  description: '已确认的 game-spec.json 路径（资料工程流程）；给了 spec 就不再需要 brief',
};

export function apply(ctx) {
  const hub = createHub(ctx, { engineDir: ENGINE });
  try {
    ctx.effect(() => () => { try { hub.dispose(); } catch (e) { /* ignore */ } }, 'dsh-xiaobao-game-engine: studio hub');
  } catch (e) { /* ignore */ }
  try { hub.ensureServer().catch(() => {}); } catch (e) { /* ignore */ }
  const notify = (exec, dir, tool) => {
    try { if (dir) hub.noteToolComplete({ agent: exec && exec.agent, dir: String(dir), tool }); } catch (e) { /* ignore */ }
  };
  const definitions = [
    {
      name: 'game_genres',
      description: '支持原创游戏和现成基底两种方式。原创可直接用 game_forge({brief,dir,genre:"original"})，无须从列表选择。列出小宝游戏引擎内置玩法基因（塔防/割草/合成/排序/钩爪/放置…）、支持的引擎（html / cocos / godot）与各自适配的一句话关键词、engineOptions 与 engineGenreSupport（Godot 原生当前支持 merge / hook）。做新游戏前可先看这里，或直接 game_forge。',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => true,
      timeoutMs: 60000,
      execute: async () => engineCall(['genres'], 60000),
    },
    {
      name: 'game_plan',
      description: '规划资料或描述。mode=original 代表独立创作，requiresAuthoring 时继续用 game_forge 自主设计，不能拿内置玩法替代。支持 engine=html（默认，自研原生 JS 开发到交付）/ cocos / godot；返回 engineOptions（谁推荐、适合什么）与 engineGenreSupport。适合在真正生成前确认选型，或用户描述模糊时先看默认决策。',
      parameters: {
        type: 'object',
        properties: {
          brief: BRIEF_PARAM,program:PROGRAM_PARAM,
          files:{type:'string',description:'逗号分隔的资料绝对路径'},
          genre: { type: 'string', description: 'original 表示原创，或强制指定内置玩法 id' },
          theme: { type: 'string', description: '强制指定题材 id（可选，见 game_genres 输出里的题材列表）' },
          levels: { type: 'integer', description: '关卡数（原创 1–60，内置 6–60）' },
          title: { type: 'string', description: '指定游戏名（可选）' },
          seed: { type: 'integer', description: '随机种子（可选；同种子可复现同一套关卡与标题）' },
          engine: { type: 'string', description: 'html（默认，自研原生 JS） / cocos / godot（可选）' },
          runtime: { type: 'string', description: 'cocos-native / cocos-bridge / godot-gdscript（可选）' },
          orientation: { type: 'string', description: 'portrait / landscape（可选）' },
        },
        required: [],
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => true,
      timeoutMs: 60000,
      execute: async (args) => engineCall(['plan', '--brief', String(args.brief||''), ...(args.files?['--files',args.files]:[]),...(args.program?['--program',args.program]:[]), ...(args.genre ? ['--genre', args.genre] : []), ...(args.theme ? ['--theme', args.theme] : []), ...(args.levels ? ['--levels', String(args.levels)] : []), ...(args.title ? ['--title', args.title] : []), ...(args.seed != null ? ['--seed', String(args.seed)] : []), ...(args.engine ? ['--engine', args.engine] : []), ...(args.runtime ? ['--runtime', args.runtime] : []), ...(args.orientation ? ['--orientation', args.orientation] : [])], 60000),
    },
    {
      name: 'game_forge',
      description: '输入资料或游戏介绍即可创作游戏。默认按实际机制选型，支持独立发明玩法、编写规则和绘制场景、试玩、失败自动修正，不受内置列表限制。指定 genre=original 可强制原创。默认 engine=html，全程使用小宝自研原生 JS，Canvas 2D 或 WebGL，交付源码、可编辑规格、关卡编辑器、单文件和验收证据。复杂 3D 评估 Godot，复杂组件发行评估 Cocos。Godot 和 Cocos 原生自动生成仅支持 merge/hook。查看 plan.gaps、mapping.unmapped 和 delivery，未映射内容需单独开发。',
      parameters: {
        type: 'object',
        properties: {
          brief: { type: 'string', description: BRIEF_PARAM.description },
          files: { type:'string', description:'逗号分隔的资料绝对路径，支持 Markdown、TXT、CSV、JSON、参考图。可搭配 brief。' },
          spec: SPEC_PARAM,program:PROGRAM_PARAM,
          dir: DIR_PARAM,
          genre: { type: 'string', description: '原创填 original，也可明确选择内置玩法。默认自动判断' },
          theme: { type: 'string', description: '强制题材（可选）' },
          levels: { type: 'integer', description: '关卡数（原创 1–60，内置 6–60）' },
          title: { type: 'string', description: '游戏名（可选，默认由题材+基因生成）' },
          seed: { type: 'integer', description: '随机种子（可选）' },
          engine: { type: 'string', description: '运行时：html（默认，自研原生 JS）、cocos（Cocos Creator 3.8 工程）或 godot（Godot 4.8 GDScript 原生工程）。描述里出现 Godot/Cocos 会自动选对应引擎' },
          runtime: { type: 'string', description: 'Cocos 目标：cocos-native（默认）/ cocos-bridge；Godot 固定 godot-gdscript（可省略）' },
          orientation: { type: 'string', description: '方向：portrait / landscape（默认按玩法；资料里写了横/竖屏会覆盖默认）' },
          check: { type: 'boolean', description: '是否跑完整自检（默认 true；false 时只写工程+构建，快很多）' },
          browser: { type: 'boolean', description: '自检是否包含无头浏览器与截图（默认 true；机器没有 Chrome 时传 false）' },
          overwrite: { type: 'boolean', description: '目录非空时是否覆盖（默认 false）' },
        },
        required: ['dir'],
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => false,
      timeoutMs: 900000,
      execute: async (args, exec) => {
        if (!args.brief && !args.spec && !args.files && !args.program) throw new Error('game_forge 需要 brief、files、program 或 spec');
        const argv = ['forge', '--dir', String(args.dir)];
        if(args.program)argv.push('--program',String(args.program));
        if (args.files) argv.push('--files',String(args.files));
        if (args.brief) argv.push('--brief', String(args.brief));
        if (args.spec) argv.push('--spec', String(args.spec));
        if (args.orientation) argv.push('--orientation', String(args.orientation));
        if (args.runtime) argv.push('--runtime', String(args.runtime));
        if (args.genre) argv.push('--genre', String(args.genre));
        if (args.theme) argv.push('--theme', String(args.theme));
        if (args.levels!=null) argv.push('--levels', String(args.levels));
        if (args.title) argv.push('--title', String(args.title));
        if (args.seed != null) argv.push('--seed', String(args.seed));
        if (args.engine) argv.push('--engine', String(args.engine));
        if (args.check === false) argv.push('--no-check');
        if (args.browser === false) argv.push('--no-browser');
        if (args.overwrite) argv.push('--overwrite');
        const data = await withOriginal(ctx,args,exec,extra=>engineCall([...argv,...extra],900000));
        const out = compactForge(data);
        if (data && data.ok !== false) notify(exec, data.dir || String(args.dir), 'game_forge');
        return out;
      },
    },
    {
      name: 'game_build',
      description: '重新构建游戏产物：HTML 工程 → 单文件离线版 dist/<游戏名>.html；Cocos 工程 → Cocos CLI 构建 build/web-mobile/index.html；Godot 工程 → headless 加载校验 + Web 导出 build/web/index.html（供工作台 iframe 预览；需 4.8 export templates）。改完 content / rules 后用它。',
      parameters: {
        type: 'object',
        properties: { dir: { type: 'string', description: '游戏工程目录（game_forge 返回的 dir）' } },
        required: ['dir'],
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => true,
      timeoutMs: 180000,
      execute: async (args, exec) => {
        const r = await engineCall(['build', '--dir', String(args.dir)], 180000);
        if (r && r.ok !== false) notify(exec, String(args.dir), 'game_build');
        return r;
      },
    },
    {
      name: 'game_spec',
      description: '资料工程流程：导入资料 / 生成并校验游戏规格 / 增量更新。action=import：把 md/txt/json/csv/图片（docx/pdf/xlsx 需旁车 .extracted.json）索引成 design/sources.json；action=build：由资料生成 game-spec.json + game-spec.md + traceability.json；action=validate：校验规格；action=update：用改过的规格增量更新自研原生 JS 或原生 Cocos 工程（字段级合并、保留手工改动、冲突候选）；action=preview：只看差异不落盘。',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', description: 'import | build | validate | update | preview' },
          program:PROGRAM_PARAM,genre:{type:'string',description:'build 时指定 original 强制独立创作或指定内置玩法'},
          dir: { type: 'string', description: '工程目录（design/ 与 sources/ 所在目录）' },
          files: { type: 'string', description: '逗号分隔的资料文件（相对 dir 或绝对路径）' },
          brief: { type: 'string', description: '一句话需求（可空，资料里也可包含）' },
          notes: { type: 'string', description: '用户补充说明（可选）' },
          source:{type:'string',description:'原创游戏 preview/update 可传改过的规则 JS 源码路径'},
          spec: { type: 'string', description: '规格文件路径（validate/update 用；update 省略则读 <dir>/design/game-spec.json）' },
          engine: { type: 'string', description: 'build 时的引擎：html / cocos / godot' },
          runtime: { type: 'string', description: 'build 时的 Cocos 目标：cocos-native（默认）/ cocos-bridge' },
          orientation: { type: 'string', description: 'portrait / landscape（可选，覆盖资料默认）' },
          levels: { type: 'integer', description: '没有关卡 CSV 时的关卡数（可选）' },
        },
        required: ['action', 'dir'],
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => false,
      timeoutMs: 900000,
      execute: async (args, exec) => {
        const action = String(args.action || '');
        let r;
        if (action === 'import') r = await engineCall(['import', '--dir', String(args.dir), ...(args.files ? ['--files', String(args.files)] : []), ...(args.brief ? ['--brief', String(args.brief)] : []), ...(args.notes ? ['--notes', String(args.notes)] : [])], 300000);
        else if (action === 'build') r = await withOriginal(ctx,args,exec,extra=>engineCall(['spec', '--dir', String(args.dir),...extra,...(args.program?['--program',args.program]:[]),...(args.genre?['--genre',args.genre]:[]), ...(args.brief ? ['--brief', String(args.brief)] : []), ...(args.files ? ['--files', String(args.files)] : []), ...(args.engine ? ['--engine', String(args.engine)] : []), ...(args.runtime ? ['--runtime', String(args.runtime)] : []), ...(args.orientation ? ['--orientation', String(args.orientation)] : []), ...(args.levels ? ['--levels', String(args.levels)] : [])], 600000),{spec:true});
        else if (action === 'validate') r = await engineCall(['validate-spec', '--spec', String(args.spec || path.join(String(args.dir), 'design', 'game-spec.json'))], 60000);
        else if (action === 'update' || action === 'preview') r = await engineCall(['update', '--dir', String(args.dir), ...(args.spec ? ['--spec', String(args.spec)] : []), ...(args.source ? ['--source',args.source] : []),...(action === 'preview' ? ['--preview'] : [])], 900000);
        else return { ok: false, error: { code: 'E_ACTION', message: '未知 action：' + action } };
        if (r && r.ok !== false && action !== 'validate' && action !== 'preview') notify(exec, String(args.dir), 'game_spec:' + action);
        return r;
      },
    },
    {
      name: 'game_check',
      description: '对已生成工程跑交付自检：HTML 档 = 数据校验 / 机器人逐关仿真（要求全通关且摆烂不通关）/ 单文件零外部引用 / 无头浏览器；Cocos 档 = 工程结构 / Cocos CLI 构建 / 逐关仿真 / 无头 Chrome(WebGL) 启动·战斗·结算冒烟与截图 / 玩家流程 / 视觉清单 / Bot 批量退化检查 / 独立审计；Godot 档 = 结构 / headless 加载 / 逐关 bot 仿真+摆烂反例 / Godot 真机标题·战斗截图 / Web 导出 / 门禁（写 godot-check.json）。',
      parameters: {
        type: 'object',
        properties: {
          dir: { type: 'string', description: '游戏工程目录' },
          browser: { type: 'boolean', description: '是否包含浏览器/真机截图冒烟（默认 true；Godot 为真机 Godot 窗口截图）' },
        },
        required: ['dir'],
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => true,
      timeoutMs: 600000,
      execute: async (args, exec) => {
        const data = await engineCall(['check', '--dir', String(args.dir), ...(args.browser === false ? ['--no-browser'] : [])], 600000);
        if (data && data.ok !== false) notify(exec, String(args.dir), 'game_check');
        if (data && data.report) return { ok: data.ok, report: data.report, quality: data.quality || data.report.quality || null, production: data.production || null };
        return lossless(data);
      },
    },
    {
      name: 'game_docs',
      description: '为已生成工程刷新「AI 工作室」文档包（production/）并重算 24 道交付门禁（含 G21 视觉清单、G22 策略退化反例、G23 真人盲测、G24 独立审计）：一页纸、概念、支柱、系统 GDD、关卡与难度、经济模型、UX/HUD、美术/声音圣经、无障碍、测试计划、发布清单、风险、本地化、玩家旅程、复盘、团队角色、GATES。读取工程里的 content 自动填表，不重新构建。',
      parameters: {
        type: 'object',
        properties: {
          dir: { type: 'string', description: '游戏工程目录（game_forge 返回的 dir）' },
        },
        required: ['dir'],
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => true,
      timeoutMs: 120000,
      execute: async (args) => engineCall(['docs', '--dir', String(args.dir)], 120000),
    },
    {
      name: 'game_preview',
      description: '实时预览工作台（Agent 侧）：查看当前工程/预览地址；列出工作区里的游戏工程并切换；读取用户在右侧预览面板里最新一次选区（区域、命中元素、截图路径）；用无头浏览器对预览截图（可进入指定关卡并自动演示）。用户在预览里框选/点选区域并提交修改时，会作为【小宝引擎 · 选区修改】消息发给你；也可用 action=last_selection 主动取最近选区。默认操作 action=status。',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', description: 'status（默认）| projects | select_project | last_selection | capture' },
          dir: { type: 'string', description: '工程目录或工程 id/名称（可选；默认当前会话工程）' },
          level: { type: 'integer', description: 'capture 时要进入的关卡（默认 1）' },
          auto: { type: 'boolean', description: 'capture 时是否开启机器人自动演示（默认 true）' },
          seconds: { type: 'integer', description: 'capture 前等待秒数（默认 2）' },
        },
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => true,
      timeoutMs: 60000,
      execute: async (args, exec) => lossless(await hub.toolPreview({ agent: exec && exec.agent, action: args.action || 'status', projectParam: args.dir || '', level: args.level ?? 1, auto: args.auto !== false, seconds: args.seconds ?? 2 })),
    },
    {
      name: 'game_director',
      description: '多智能体开发引导（AI Director · v2.5 向导 2.0）：5 个独立角色（关卡与玩法/系统与数值/玩家体验/美术与 UI/QA 与风险）并行评审，再由制作人综合出 3–5 个排序后的下一步方案（含依据、步骤、工作量/影响/风险、可直接发给实现 Agent 的 prompt，以及大白话讲解 / 做完能得到什么 / 大概耗时 / 做完怎么检查）。结果还包含 review.guide：7 步开发路线「你现在在哪」、6 维全流程体检、现在最值得做的一件事、术语人话解释——规则引擎降级也能给出完整引导。结果在右侧「AI 引导」面板展示。action=review 立即评审（可传 focus 如“关卡节奏”“新手引导”）；action=latest 读取最近评审（含 guide）。每次 game_check / game_build / game_forge / game_ai_edit 完成后也会自动触发评审。',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', description: 'review（默认，重新评审）| latest（读最近评审）' },
          focus: { type: 'string', description: '本次评审关注点（可选，例如“关卡 20 关之后怎么扩展”“美术观感”）' },
          dir: { type: 'string', description: '工程目录或工程 id/名称（可选；默认当前会话工程）' },
        },
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => true,
      timeoutMs: 300000,
      execute: async (args, exec) => lossless(await hub.toolDirector({ agent: exec && exec.agent, action: args.action || 'review', focus: args.focus || '', projectParam: args.dir || '' })),
    },
    {
      name: 'game_video',
      description: '游戏视频能力：用无头 Chrome 打开实时预览，壳页以 canvas.captureStream + MediaRecorder 录下真实游戏画面（默认机器人自动演示；不依赖界面打开），再用 ffmpeg 转 MP4（H.264）/GIF/海报/3×2 分镜，存到工程 videos/<id>/。action=record（默认）录制（可带 seconds/level/fps/review）；action=review 用多模态模型审片（画面+验收数据 → 评分/问题/建议，写入 videos/<id>/review.json）；action=list 列出已录视频。',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', description: 'record（默认）| review | list' },
          dir: { type: 'string', description: '工程目录或工程 id/名称（可选；默认当前会话工程）' },
          level: { type: 'integer', description: '录制关卡（默认自动选典型关卡）' },
          seconds: { type: 'integer', description: '录制秒数 2–30（默认 8）' },
          fps: { type: 'integer', description: '录制帧率（默认 30）' },
          review: { type: 'boolean', description: '录制后立刻做 AI 审片（默认 false）' },
          videoId: { type: 'string', description: 'review 指定视频 id（默认最新）' },
        },
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => false,
      timeoutMs: 300000,
      execute: async (args, exec) => lossless(await hub.toolVideo({ agent: exec && exec.agent, action: args.action || 'record', projectParam: args.dir || '', level: args.level, seconds: Math.max(2, Math.min(30, Number(args.seconds) || 8)), fps: Number(args.fps) || 30, review: !!args.review, videoId: args.videoId || '' })),
    },
    {
      name: 'game_ai_edit',
      description: 'AI 直接修改（代码构建模型）：按自然语言指令（可带最近的选区 selectionId）让模型对当前工程源文件产出「精确 find/replace」编辑 → 校验唯一匹配 → 自动备份并应用 → 运行 game_check（含构建/浏览器/审计）→ 成功保留；失败自动回滚并恢复原验收状态。适合颜色/字号/文案/布局/按钮/绘制/规则逻辑等展示与实现修改；若涉及关卡数值/规则参数等规格字段，会返回 NEED_SPEC_UPDATE 提示改走 game_spec update（或让对话 Agent 完成）。',
      parameters: {
        type: 'object',
        properties: {
          instruction: { type: 'string', description: '自然语言修改要求（例如“把顶部金币文字再大一点、颜色更亮” / “暂停按钮移到右上角并放大到 64px”）' },
          dir: { type: 'string', description: '工程目录或工程 id/名称（可选；默认当前会话工程）' },
          selectionId: { type: 'string', description: '预览选区 id（可选；默认用最近一次选区）' },
          dryRun: { type: 'boolean', description: '只生成并校验编辑计划，不写入/不验收（默认 false）' },
        },
        required: ['instruction'],
        additionalProperties: false,
      },
      output: { schema: outSchema, render },
      isConcurrencySafe: () => false,
      timeoutMs: 900000,
      execute: async (args, exec) => lossless(await hub.toolQuickEdit({ agent: exec && exec.agent, instruction: String(args.instruction || ''), selectionId: args.selectionId || '', projectParam: args.dir || '', dryRun: !!args.dryRun })),
    },
  ];

  for (const def of definitions) {
    ctx.effect(() => ctx.tools.register(def), 'dsh-xiaobao-game-engine: ' + def.name);
  }

  // /xb-game 命令：给 Web 界面（右侧工作台）提供预览端口/评审/录制入口；也方便脚本调用。
  // recordInput:false 避免把内部 info 参数写进对话记录（只记录命令运行本身）。
  try {
    const registerCommand = (c) => {
      try {
        if (!c.commands || typeof c.commands.register !== 'function') return;
        c.effect(() => c.commands.register({
          name: 'xb-game',
          description: '小宝游戏引擎工作台：查看预览端口/工程（info）、评审（review [关注点]）、录制视频（video [秒数]）、预览地址（preview）',
          input: { hint: 'info | status | review [关注点] | video [秒数] | preview' },
          recordInput: false,
          handler: async (inv) => {
            try { return await hub.bootstrapForCommand({ agent: inv.agent, rawInput: inv.rawInput || '', signal: inv.signal }); }
            catch (e) { return { kind: 'error', text: '小宝工作台命令失败：' + String((e && e.message) || e) }; }
          },
        }), 'dsh-xiaobao-game-engine: /xb-game');
      } catch (e) {
        try { ctx.logger?.warn?.('xiaobao-game-engine /xb-game 注册失败: ' + String(e && e.message || e)); } catch (err) { /* ignore */ }
      }
    };
    if (typeof ctx.inject === 'function') ctx.inject(['commands'], (c) => registerCommand(c));
    else if (ctx.commands) registerCommand(ctx);
  } catch (e) { /* 命令可选，失败不影响工具面 */ }

  // 随包 skill：与工具配套的「游戏开发方法论 + 流水线作业指导」
  const registerSkill = (c) => {
    try {
      if (!c.skills || typeof c.skills.registerProvider !== 'function') return;
      c.skills.registerProvider(() => skillProvider());
    } catch (e) {
      try { ctx.logger?.warn?.('xiaobao-game-engine skill 注册失败: ' + String(e && e.message || e)); } catch (err) { /* ignore */ }
    }
  };
  try {
    if (typeof ctx.inject === 'function') ctx.inject(['skills'], (c) => registerSkill(c));
    else if (ctx.skills) registerSkill(ctx);
  } catch (e) { /* skill 可选，失败不影响工具面 */ }
}

/* ---------------------------- 随包 skill ---------------------------- */
import { readFileSync } from 'node:fs';

const SKILL_FILE = path.join(HERE, 'skills', 'xiaobao-game-engine', 'SKILL.md');
let cached = null;
function readSkill() {
  if (cached !== null) return cached;
  try {
    const raw = readFileSync(SKILL_FILE, 'utf8');
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
    if (!m) { cached = null; return null; }
    const meta = {};
    for (const line of m[1].split(/\r?\n/)) {
      const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
      if (!kv) continue;
      let v = kv[2].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      meta[kv[1]] = v;
    }
    if (!meta.name || !meta.description) { cached = null; return null; }
    cached = { name: meta.name, description: meta.description, content: raw.slice(m[0].length), file: SKILL_FILE };
    return cached;
  } catch (e) { cached = null; return null; }
}
function skillProvider() {
  const skill = readSkill();
  if (!skill) throw new Error('xiaobao-game-engine skill 文件缺失或 frontmatter 非法');
  const base = { kind: 'directory', path: path.dirname(skill.file).split(path.sep).join('/') };
  const candidate = {
    name: skill.name, description: skill.description,
    invocation: { modelInvocable: true, userInvocable: true },
    source: 'bundled', provider: 'dsh-xiaobao-game-engine', rank: 620,
    resourceBase: base, path: skill.file, locator: skill.file,
  };
  return {
    name: 'dsh-xiaobao-game-engine',
    list: async () => [candidate],
    get: async () => ({ ...candidate, content: skill.content }),
  };
}
