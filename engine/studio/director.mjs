/* =========================================================================
 * engine/studio/director.mjs —— 多智能体开发引导（AI Director）
 *
 * 一次评审 = 5 个独立角色子智能体并行评审（关卡/系统/玩家/美术/QA，各自独立上下文）
 *          + 1 个「制作人」智能体综合取舍 → 3–5 个可执行的下一步方案（可直接交给 Agent 执行）。
 * 模型不可用时降级为「规则引擎方案」（由验收数据推导，仍给出多个可选方案）。
 * 每次开发完成（构建/自检/快速修改/对话工具完成）由 hub 自动触发，结果写入
 * <project>/.xiaobao/reviews/，供右侧「开发引导」窗口展示。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { studioChat, studioJson, resolveRoute, llmAvailable, saveImageAttachment, routeLabel, clip } from './llm.mjs';
import { collectFacts, pickScreenshots } from './projects.mjs';

const ROLE_DEFS = [
  {
    id: 'level', name: '关卡与玩法设计师',
    system: [
      '你是关卡与玩法设计师（10 年休闲/策略游戏经验）。基于给定的项目事实（关卡时长、通关率、目标、规则、验收数据），判断：',
      '1) 关卡曲线与节奏是否合理（太快/太慢/跳变/重复）；2) 核心机制是否真的承重（关键策略是否必要）；3) 下一步应该做哪些关卡/玩法内容或调整。',
      '必须引用事实中的具体数字/关卡号/机制；不要泛泛而谈。若事实不足，明确指出缺什么数据。输出务必精炼：findings 最多 4 条、proposals 最多 2 条，每条 1–2 句。',
      '只输出 JSON：{"role":"关卡与玩法设计师","verdict":"一句判断","findings":[{"issue":"...","evidence":"引用数字/关卡","severity":"high|medium|low"}],"proposals":[{"title":"...","why":"...","how":["..."],"expected":"...","effort":"S|M|L","impact":"high|medium|low"}]}',
    ].join('\n'),
  },
  {
    id: 'systems', name: '系统与数值设计师',
    system: [
      '你是系统与数值设计师。审视经济循环、成长/解锁、难度曲线、重玩价值、留存钩子与开发成本；判断数值与系统是否存在「看似有、其实不承重」的设计。',
      '结合验收数据（bot 批量通关率、退化策略、等级时长）给出判断；不要空谈。输出务必精炼：findings 最多 4 条、proposals 最多 2 条。',
      '只输出 JSON：{"role":"系统与数值设计师","verdict":"一句判断","findings":[{"issue":"...","evidence":"...","severity":"high|medium|low"}],"proposals":[{"title":"...","why":"...","how":["..."],"expected":"...","effort":"S|M|L","impact":"high|medium|low"}]}',
    ].join('\n'),
  },
  {
    id: 'player', name: '玩家体验官',
    system: [
      '你是一名第一次接触这个游戏的新玩家（不是设计师）。根据截图与项目事实，描述：第一眼看到什么、3 分钟内是否知道该做什么、哪里会困惑/卡住、哪里爽、会不会想再玩一局、会不会推荐给朋友。',
      '要诚实、具体，代表真实玩家而不是替设计辩护。附有截图时请结合画面说。输出务必精炼：findings 最多 4 条、proposals 最多 2 条。',
      '只输出 JSON：{"role":"玩家体验官","verdict":"一句判断","findings":[{"issue":"...","evidence":"画面/数据","severity":"high|medium|low"}],"proposals":[{"title":"...","why":"...","how":["..."],"expected":"...","effort":"S|M|L","impact":"high|medium|low"}]}',
    ].join('\n'),
  },
  {
    id: 'art', name: '美术与 UI 审片',
    system: [
      '你是美术与 UI 审片人（Art & UX Director）。结合截图（若附）与视觉清单/门禁数据，评价：HUD 可读性与排版、层级与配色、留白/拥挤、字体/字号、动效反馈、竖/横屏适配、是否显得廉价或有「AI 味」、与题材气质是否一致。',
      '给出具体到画面位置/元素的问题与可执行改法；不要只说“多加点细节”。输出务必精炼：findings 最多 4 条、proposals 最多 2 条。',
      '只输出 JSON：{"role":"美术与 UI 审片","verdict":"一句判断","findings":[{"issue":"...","evidence":"画面位置/视觉清单","severity":"high|medium|low"}],"proposals":[{"title":"...","why":"...","how":["..."],"expected":"...","effort":"S|M|L","impact":"high|medium|low"}]}',
    ].join('\n'),
  },
  {
    id: 'qa', name: 'QA 与发布风险',
    system: [
      '你是 QA 与发布负责人。找问题：未通过/未评估的门禁、退化策略（不操作/不合成/乱点/不加速也能过）、独立审计缺口（缺规格/缺证据/缺截图）、构建与真机风险、平台/合规/范围风险、测试盲区。',
      '按风险等级列出；同时给出降低风险的下一步。输出务必精炼：findings 最多 4 条、proposals 最多 2 条。',
      '只输出 JSON：{"role":"QA 与发布风险","verdict":"一句判断","findings":[{"issue":"...","evidence":"门禁/审计/数据","severity":"high|medium|low"}],"proposals":[{"title":"...","why":"...","how":["..."],"expected":"...","effort":"S|M|L","impact":"high|medium|low"}]}',
    ].join('\n'),
  },
];

const PRODUCER_SYSTEM = [
  '你是这款游戏的主理人 / 制作人（15 年独立游戏经验，偏好小步快跑、可验证、先做最影响体验的事）。',
  '下面给你：项目事实 JSON + 5 位角色（关卡、系统、玩家、美术、QA）的独立评审 JSON。请做完整思考并综合取舍：',
  '1) 合并共识、去掉重复与空话，指出角色之间的分歧与你的取舍；',
  '2) 给出「接下来最值得做的 3–5 个方案」，按优先级排序，明确推荐 1 个（recommended=true）；',
  '3) 方案必须具体可执行：至少覆盖「关卡/玩法内容」「体验/视觉/引导」「风险/质量/技术」三类中的不同方向（可合并，但不要 5 个都是美术）；',
  '4) 每个方案的 prompt 字段写成可以直接发给实现 Agent 的完整中文指令（包含：工程路径/目标/具体步骤/涉及文件或关卡/验收标准：game_build + game_check 通过且不跳过浏览器与审计），不要写“你来决定”之类的空话；',
  '5) 证据必须来自事实（数字、关卡号、门禁 ID、审计项），不要编造；数据不足时在方案里先补数据/先验证。',
  '只输出一个 JSON 对象（不要 Markdown 代码块、不要解释）；文字精炼、确保 JSON 完整闭合。结构：',
  '{"headline":"一句现状判断（≤30字）","assessment":"完整思考（3–5 句：现在在哪、最关键的问题/机会、为什么这样排序）","strengths":["..."],"problems":[{"problem":"...","evidence":"...","severity":"high|medium|low"}],"options":[{"category":"关卡|玩法|系统|美术|交互|引导|技术|质量|发布","title":"≤20字","oneLiner":"≤40字","whyNow":"为什么是现在（1–2句）","evidence":["引用事实"],"plan":["步骤1","步骤2"],"effort":"S|M|L","impact":"high|medium|low","risk":"主要风险","files":["可能涉及的路径或目录"],"prompt":"可直接发给实现 Agent 的完整指令","recommended":true}],"disagreements":[{"topic":"分歧点","views":[{"role":"角色名","stance":"立场"}],"takeaway":"制作人的取舍建议"}],"nextQuestion":"需要人拍板的一个问题","roleSummaries":[{"role":"角色名","verdict":"该角色的一句话判断"}]}',
].join('\n');

const REVIEW_SCHEMA_HINT = '注意：如果项目事实里没有关卡时长等数据，先基于可见数据判断，并建议先跑验收/仿真补齐；不要编造数字。';

export function recentReviewBrief(project) {
  try {
    const latest = JSON.parse(fs.readFileSync(path.join(project.dir, '.xiaobao', 'reviews', 'latest.json'), 'utf8'));
    return { id: latest.id, at: latest.createdAt, headline: latest.headline, optionTitles: (latest.options || []).map((o) => o.title), nextQuestion: latest.nextQuestion };
  } catch (e) { return null; }
}

function compactFacts(facts, previous) {
  const f = JSON.parse(JSON.stringify(facts || {}));
  // 控制输入体积：关卡逐关行不重复塞两份
  if (f.report) {
    if (f.report.runtimeSim && Array.isArray(f.report.runtimeSim.rows)) {
      f.report.sim = f.report.sim ? { ...f.report.sim, levels: (f.report.sim.levels || []).slice(0, 12) } : null;
      f.report.runtimeSim.rows = f.report.runtimeSim.rows.slice(0, 60);
    }
    if (f.report.sim && Array.isArray(f.report.sim.levels)) f.report.sim.levels = f.report.sim.levels.slice(0, 60);
    if (f.report.browser) f.report.browser = f.report.browser;
  }
  if (f.spec && Array.isArray(f.spec.requirements)) f.spec.requirements = f.spec.requirements.slice(0, 24);
  if (f.spec && Array.isArray(f.spec.rules)) f.spec.rules = f.spec.rules.slice(0, 28);
  f.recentReview = previous || null;
  return f;
}

function sanitizeString(v, n = 300) { return String(v == null ? '' : v).trim().slice(0, n); }
function sanitizeArray(v, n = 6, fn = (x) => sanitizeString(x, 200)) { return (Array.isArray(v) ? v : []).slice(0, n).map(fn).filter((x) => (typeof x === 'string' ? x.length > 0 : x != null)); }
function normSeverity(s) { return ['high', 'medium', 'low'].includes(s) ? s : 'medium'; }
function normEffort(s) { return ['S', 'M', 'L'].includes(s) ? s : 'M'; }
function normImpact(s) { return ['high', 'medium', 'low'].includes(s) ? s : 'medium'; }
function normCategory(s) {
  const raw = String(s || '').trim();
  const allowed = ['关卡', '玩法', '系统', '美术', '交互', '引导', '技术', '质量', '发布'];
  if (allowed.includes(raw)) return raw;
  for (const a of allowed) if (raw.includes(a)) return a;
  return '玩法';
}

function normalizeReview(raw, { project, id, trigger, focus, model, source, roleResults, facts }) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const options = (Array.isArray(r.options) ? r.options : []).slice(0, 6).map((o, i) => ({
    id: 'opt-' + (i + 1),
    rank: i + 1,
    category: normCategory(o.category),
    title: sanitizeString(o.title || o.name || '方案 ' + (i + 1), 40) || '方案 ' + (i + 1),
    oneLiner: sanitizeString(o.oneLiner || o.summary || o.why || '', 90),
    whyNow: sanitizeString(o.whyNow || o.why || '', 320),
    evidence: sanitizeArray(o.evidence, 6, (x) => sanitizeString(x, 160)).filter(Boolean),
    plan: sanitizeArray(o.plan || o.steps, 6, (x) => sanitizeString(x, 220)).filter(Boolean),
    effort: normEffort(o.effort),
    impact: normImpact(o.impact),
    risk: sanitizeString(o.risk || '', 200),
    files: sanitizeArray(o.files, 6, (x) => sanitizeString(x, 120)).filter(Boolean),
    prompt: sanitizeString(o.prompt || '', 2600),
    recommended: !!o.recommended,
  })).filter((o) => o.title);
  if (options.length) {
    let rec = options.find((o) => o.recommended);
    if (!rec) { options[0].recommended = true; rec = options[0]; }
    for (const o of options) if (o !== rec) o.recommended = false;
    if (!options.some((o) => o.prompt)) { for (const o of options) if (!o.prompt) o.prompt = fallbackOptionPrompt(project, o); }
  }
  const roles = (Array.isArray(roleResults) ? roleResults : []).map((rr) => ({
    id: rr.id, name: rr.name, ok: !!rr.ok, verdict: rr.verdict || (rr.error ? '未完成：' + rr.error : ''), topFinding: rr.topFinding || '',
    findings: (Array.isArray(rr.findings) ? rr.findings : []).slice(0, 4).map((f) => ({ issue: sanitizeString(f.issue, 220), evidence: sanitizeString(f.evidence, 160), severity: normSeverity(f.severity) })),
    proposals: (Array.isArray(rr.proposals) ? rr.proposals : []).slice(0, 2).map((p) => ({ title: sanitizeString(p.title, 80), why: sanitizeString(p.why, 240), effort: normEffort(p.effort), impact: normImpact(p.impact) })),
    error: rr.error || null, ms: rr.ms || null,
  }));
  let roleSummaries = (Array.isArray(r.roleSummaries) ? r.roleSummaries : []).map((x) => ({ role: sanitizeString(x.role, 40), verdict: sanitizeString(x.verdict, 240) })).filter((x) => x.role || x.verdict);
  if (!roleSummaries.length) roleSummaries = roles.map((rr) => ({ role: rr.name, verdict: rr.verdict, ok: rr.ok }));
  return {
    id, projectId: project.id, projectTitle: project.title || project.name, projectDir: project.dir, engine: project.engine, genre: project.genre,
    createdAt: new Date().toISOString(), trigger: trigger || 'manual', focus: focus || '', source: source || 'heuristic', model: model || null,
    headline: sanitizeString(r.headline || '暂无结论', 60),
    assessment: sanitizeString(r.assessment || '', 1200),
    strengths: sanitizeArray(r.strengths, 6, (x) => sanitizeString(x, 200)).filter(Boolean),
    problems: (Array.isArray(r.problems) ? r.problems : []).slice(0, 8).map((p) => ({ problem: sanitizeString(p.problem || p.issue || '', 220), evidence: sanitizeString(p.evidence || '', 180), severity: normSeverity(p.severity) })).filter((p) => p.problem),
    options,
    disagreements: (Array.isArray(r.disagreements) ? r.disagreements : []).slice(0, 4).map((d) => ({ topic: sanitizeString(d.topic, 100), views: (Array.isArray(d.views) ? d.views : []).slice(0, 5).map((v) => ({ role: sanitizeString(v.role, 40), stance: sanitizeString(v.stance, 240) })), takeaway: sanitizeString(d.takeaway || d.producer || d.resolution || '', 240) })),
    nextQuestion: sanitizeString(r.nextQuestion || '', 240),
    roleSummaries, roles,
    context: {
      checks: facts && facts.report ? facts.report.checks : null,
      gates: facts && facts.gates ? facts.gates.counts : null,
      bot: facts && facts.report && facts.report.botBatch ? facts.report.botBatch : null,
      visual: facts && facts.report ? facts.report.visual : null,
      levels: facts && facts.levelStats ? facts.levelStats : null,
      lastRun: facts && facts.lastRun ? facts.lastRun : null,
      shots: facts && facts.shots ? facts.shots.slice(0, 4) : [],
      videos: facts && facts.videos ? facts.videos.slice(0, 2) : [],
      spec: facts && facts.spec ? { gameId: facts.spec.gameId, requirements: facts.spec.requirements.length, rules: facts.spec.rulesCount } : null,
    },
  };
}

function outputToRoleResult(def, out) {
  const j = out && out.json;
  const findings = (Array.isArray(j && j.findings) ? j.findings : []).slice(0, 6).map((f) => ({ issue: sanitizeString(f.issue, 220), evidence: sanitizeString(f.evidence, 160), severity: normSeverity(f.severity) }));
  const proposals = (Array.isArray(j && j.proposals) ? j.proposals : []).slice(0, 4).map((p) => ({ title: sanitizeString(p.title, 80), why: sanitizeString(p.why, 240), how: sanitizeArray(p.how, 5, (x) => sanitizeString(x, 180)), effort: normEffort(p.effort), impact: normImpact(p.impact) }));
  return {
    id: def.id, name: def.name, ok: !!out.ok, error: out.error || null, ms: out.ms || null,
    verdict: sanitizeString((j && j.verdict) || (findings[0] && findings[0].issue) || '', 300),
    findings, proposals,
    topFinding: findings[0] ? `${findings[0].issue}（${findings[0].severity}）` : '',
    rawText: out.ok ? undefined : clip(out.text || '', 600),
  };
}

/* ------------------------------ 启发式降级方案（无模型也能给方向） ------------------------------ */
function sevRank(s) { return s === 'high' ? 0 : s === 'medium' ? 1 : 2; }
function heuristicReview({ project, facts, id, trigger, focus }) {
  const r = facts.report || {};
  const s = r.stats || {};
  const problems = [];
  const strengths = [];
  if (r.ok === false || (r.delivery && r.delivery.status === 'fail')) problems.push({ problem: '最近一次自检未通过', evidence: (r.failures || []).slice(0, 2).map((f) => f.name + ':' + f.msg).join('；') || 'check fail', severity: 'high' });
  if (r.delivery && r.delivery.status === 'incomplete') problems.push({ problem: '验收未完成：' + ((r.delivery.missing || []).join('、') || '有未评估项'), evidence: 'delivery=' + r.delivery.status, severity: 'high' });
  const checks = r.checks || [];
  for (const c of checks) if (c.status === 'fail') problems.push({ problem: `检查项 ${c.name} 未通过`, evidence: c.name + ':fail', severity: 'high' });
  const vis = s.visual;
  if (vis && vis.issues && vis.issues.length) for (const it of vis.issues.slice(0, 4)) problems.push({ problem: `视觉/可读性：${it.detail || it.type}`, evidence: (it.path || '') + ' · ' + (it.type || ''), severity: it.severity === 'fail' ? 'high' : 'medium' });
  const bot = s.botBatch;
  if (bot && bot.anomalies) for (const a of bot.anomalies) if (a.severity === 'fail' || a.severity === 'warn') problems.push({ problem: `策略/难度：${a.detail}`, evidence: 'bot-batch: ' + a.type, severity: a.severity === 'fail' ? 'high' : 'medium' });
  const audit = s.audit;
  if (audit && audit.status === 'fail') problems.push({ problem: '独立审计发现问题', evidence: (audit.checks || []).filter((c) => c.status === 'fail').map((c) => c.id).join(',') || 'audit fail', severity: 'high' });
  if (audit && audit.status === 'incomplete') problems.push({ problem: '独立审计有未评估项（常见原因：缺规格 / 缺证据）', evidence: (audit.checks || []).filter((c) => c.status === 'unevaluated').map((c) => c.id).join(',') || 'audit incomplete', severity: 'medium' });
  if (!facts.spec) problems.push({ problem: '没有 design/game-spec.json：无法做规格↔内容对账与需求追溯', evidence: 'audit A0-spec unevaluated', severity: 'medium' });
  if (!r || !r.runId) problems.push({ problem: '没有最近一次验收报告（cocos-check/check-report）', evidence: '缺少 check 证据', severity: 'medium' });
  const ls = facts.levelStats;
  if (ls) {
    if (ls.avgSeconds != null && ls.avgSeconds < 20) problems.push({ problem: `单关平均仅 ${ls.avgSeconds}s，节奏偏短、策略空间容易不足`, evidence: `levelStats avg=${ls.avgSeconds}s（${ls.count} 关）`, severity: 'medium' });
    if (ls.avgSeconds != null && ls.avgSeconds > 150) problems.push({ problem: `单关平均 ${ls.avgSeconds}s，偏长、可能劝退`, evidence: `levelStats avg=${ls.avgSeconds}s`, severity: 'medium' });
    if (ls.maxSeconds != null && ls.minSeconds != null && ls.maxSeconds > Math.max(30, ls.minSeconds * 4)) problems.push({ problem: `关卡时长差异大（最短 ${ls.minSeconds}s / 最长 ${ls.maxSeconds}s）`, evidence: 'levelStats min/max', severity: 'medium' });
  }
  if (s.sim && s.sim.idleWins > 0) problems.push({ problem: '不操作也能通关（摆烂反例失败）', evidence: `idleWins=${s.sim.idleWins}/${s.sim.idleTotal || s.sim.total}`, severity: 'high' });
  // strengths
  if (r.ok && r.delivery && r.delivery.status === 'pass') strengths.push('本次自检通过且交付完整');
  if (s.sim && s.sim.wins != null && s.sim.wins === s.sim.total) strengths.push(`机器人 ${s.sim.wins}/${s.sim.total} 关全通关`);
  if (bot && bot.ok) strengths.push(`机器人通关率 ${Math.round((bot.summary.botWinRate || 0) * 100)}%，摆烂 ${Math.round((bot.summary.idleWinRate || 0) * 100)}%`);
  if (vis && vis.ok) strengths.push('视觉清单无越界/裁切/低对比问题');
  if (audit && audit.status === 'pass') strengths.push('独立审计通过（规格对账/构建哈希/证据诚实）');
  if (!strengths.length) strengths.push('工程可构建、可运行（以现有证据为准）');

  const sortedProblems = problems.sort((a, b) => sevRank(a.severity) - sevRank(b.severity));
  const options = [];
  const addOpt = (category, title, oneLiner, whyNow, evidence, plan, effort, impact, risk, files, prompt) => {
    options.push({ category, title, oneLiner, whyNow, evidence, plan, effort, impact, risk, files, prompt, recommended: false });
  };
  const highProblems = sortedProblems.filter((p) => p.severity === 'high');
  if (highProblems.length) {
    addOpt('质量', '先修验收红灯：' + highProblems[0].problem.slice(0, 16), '把未通过/未完成项清零，恢复可发布状态', '验收红线未过时，继续加内容会放大风险。', highProblems.slice(0, 3).map((p) => p.problem + '（' + p.evidence + '）'), ['按证据定位失败检查项', '修复后跑 game_check（含浏览器+审计）', '确认门禁全绿并记录 runId'], 'S', 'high', '修复可能牵动其他检查，需回归', ['production/GATES.md', 'cocos-check.json'], `请先修复当前工程验收红灯：${highProblems.map((p) => p.problem).join('；')}。定位证据后修复，运行 game_build 与 game_check（不跳过浏览器和审计），确认门禁通过；最后汇报改了什么与验证结果。`);
  }
  if (ls && ls.slowest && ls.slowest.length) {
    const slow = ls.slowest[0]; const fast = (ls.fastest || [])[0];
    const lvName = facts.content && facts.content.levelNames ? (facts.content.levelNames.find((x) => x.startsWith('#' + slow.id + ' ')) || '').replace(/^#\d+\s*/, '') : '';
    addOpt('关卡', `关卡节奏优化：第 ${slow.id} 关${lvName ? '「' + lvName + '」' : ''}`, '压缩最拖沓关卡，让曲线更平滑', `第 ${slow.id} 关机器人耗时 ${slow.seconds}s，是当前最慢关卡${fast ? `；最快第 ${fast.id} 关仅 ${fast.seconds}s` : ''}。`, [`第 ${slow.id} 关耗时 ${slow.seconds}s（最长）`, fast ? `第 ${fast.id} 关耗时 ${fast.seconds}s（最短）` : `平均 ${ls.avgSeconds}s`], ['对比相邻关卡的目标/波次/敌人配置', '调整该关波次数量/血量/目标或时限，使时长靠近平均且保持挑战', '跑机器人批量（bot-batch）确认通关率不下降，再跑 game_check'], 'M', 'high', '调简单可能失去挑战，需用 bot 批量验证不退化', ['design/game-spec.json 或 关卡.csv', 'content/rules'], `请优化第 ${slow.id} 关的节奏（当前机器人耗时 ${slow.seconds}s，平均 ${ls.avgSeconds}s）。先看 design/game-spec.json 与关卡数据，调整该关波次/目标/时限使时长接近平均水平；通过 game_spec update 生效，跑 bot 批量与 game_check 验证不退化，汇报改动与数据。`);
  }
  if (!facts.spec) {
    addOpt('质量', '补齐规格与证据链', '让需求可追溯、审计能全绿', '缺 game-spec 时无法对账需求与内容，后续每次改动都缺少可验证依据。', ['audit A0-spec unevaluated', '无 design/game-spec.json'], ['从现有内容/资料整理出 design/game-spec.json（或导入资料后 build）', '用 game_spec update 合并并保留手改', '重跑 game_check 与 audit，确认 G24 与追溯通过'], 'M', 'medium', '规格整理需要人工确认阈值/待定项', ['design/game-spec.json', 'sources/'], '请为当前工程补齐 design/game-spec.json 与追溯：梳理现有内容/资料到规格（requirements、规则、关卡表），运行 game_spec validate/update 与 game_check，确认 audit 通过。');
  }
  if (s.visual && s.visual.stats && (s.visual.stats.nodes != null)) {
    addOpt('美术', 'HUD 与首屏观感打磨', '提升第一眼质感与信息层级', '视觉是玩家第一判断；当前视觉清单无阻断，但仍可打磨字体层级、留白、按钮主次与题材一致性。', [`视觉清单：节点 ${s.visual.stats.nodes} / 文字 ${s.visual.stats.labels} / 最小可点 ${s.visual.stats.minButtonH || '?'}px`], ['对照最新截图，列出 3 个最影响观感的点（标题/主按钮/HUD）', '统一字号层级、主次颜色、留白与圆角；保持对比度 ≥4.5:1', '重跑 game_check，确认 G21 与截图更新'], 'M', 'medium', '过度装饰会伤可读性，需保持对比与触控尺寸', ['views/ 或 app.js/render.js', 'art.js', 'content.ts/js 配色'], '请打磨当前工程的 HUD 与首屏观感：看 shots/ 最新截图，统一标题/主按钮/HUD 的字号层级、主次与留白，保持对比度 ≥4.5:1 与触控 ≥44px；跑 game_check 验证 G21 通过并更新截图，汇报改了哪些界面元素。');
  }
  if (!(facts.videos && facts.videos.length)) {
    addOpt('发布', '录一段 8 秒演示视频并做 AI 审片', '用真实录屏检验画面与节奏，也是发布/分享素材', '目前还没有 gameplay 视频；录屏能暴露静态截图看不到的动效、节奏与手感问题。', ['videos/ 为空'], ['用 game_video 录制 8 秒自动演示（选典型关卡）', '看 AI 审片意见，挑 2–3 个高优先问题修正', '把 MP4/GIF 放进交付物并在 README/商店页使用'], 'S', 'medium', '录屏会暴露问题，需预留修复时间', ['videos/'], '请为当前工程录制一段 8 秒自动演示视频（game_video record），并做一次 AI 审片（game_video action=review）；根据审片里 P0/P1 问题修正后重录，汇报视频与审片结论。');
  }
  addOpt('玩法', '新增关卡包（+5 关）', '用已有机制扩展内容量', '核心循环已验证时，扩关卡是最直接的留存提升；先做小批量再验证曲线。', [`当前 ${project.levels || '?'} 关`, ls ? `机器人平均 ${ls.avgSeconds}s/关` : '尚无逐关时长'], ['在关卡表追加 5 关（id 连续），逐步引入 1 个新组合/约束', '目标/波次/奖励随关卡平缓上升，避免相邻难度跳变 >25%', '跑机器人逐关仿真与 bot 批量，确认全通关且摆烂 0'], 'M', 'high', '新关可能破坏曲线或引入退化策略', ['design/game-spec.json / 关卡.csv'], '请为当前工程新增 5 关（在关卡表中保持 id 连续与难度平滑），引入新的组合或约束；通过 game_spec update 生效，跑逐关仿真与 bot 批量，确保机器人全通关、摆烂不通关、无严重退化策略，再跑 game_check。');
  addOpt('引导', '新手引导与首局体验优化', '降低前 60 秒流失', '休闲游戏首位体验决定留存；用无文字或极简提示让玩家在第一关学会核心操作。', ['首关与帮助文案（事实中 help）', ls ? `首关机器人 ${ls.fastest && ls.fastest[0] ? ls.fastest[0].seconds + 's' : ls.minSeconds + 's'}` : '无逐关数据'], ['检查标题页/第一关是否在 60 秒内让玩家做出第一个正确操作', '把提示放到操作发生处（HUD/高亮/手势），避免大段说明', '找 1 位没玩过的人试玩验证；更新 playtest 记录'], 'S', 'medium', '提示过多会打扰老玩家', ['index.html/app.js/render.js 或 GameApp.ts'], '请优化新手引导与首局体验：检查标题页与第一关，确保玩家 60 秒内理解核心操作；把提示放到操作附近（高亮/简短文案/手势），避免大段说明；改完跑 game_check 并截图对比。');
  // 选 3–5 个：去重（同 category 优先保留第一个）
  const picked = [];
  const seenCat = new Set();
  const ordered = highProblems.length ? options : [...options].sort((a, b) => (a.category === '关卡' ? -1 : 0) - (b.category === '关卡' ? -1 : 0));
  for (const o of ordered) {
    if (picked.length >= 5) break;
    if (picked.length >= 3 && seenCat.has(o.category)) continue;
    seenCat.add(o.category); picked.push(o);
  }
  const finalOpts = picked.slice(0, 5).map((o, i) => ({ ...o, id: 'opt-' + (i + 1), rank: i + 1, recommended: i === 0 }));
  const headline = highProblems.length ? `先清掉 ${highProblems.length} 个高优问题，再谈扩展` : (ls && ls.avgSeconds != null && ls.avgSeconds < 20 ? '能跑通但节奏偏短，优先优化关卡与观感' : '基础已通，下一步做体验与内容深度');
  const assessment = `当前${r.ok && r.delivery && r.delivery.status === 'pass' ? '自检通过' : '验收状态见下'}${ls ? `，机器人单关平均 ${ls.avgSeconds}s` : ''}。${sortedProblems.length ? '主要有：' + sortedProblems.slice(0, 3).map((p) => p.problem).join('；') + '。' : '未见明显阻断问题。'}建议按排序先做「${finalOpts[0] ? finalOpts[0].title : '体验优化'}」，因为它直接决定下一步验证是否可信；其余方案可并行准备。`;
  return normalizeReview({
    headline,
    assessment,
    strengths: strengths.slice(0, 5),
    problems: sortedProblems.slice(0, 7),
    options: finalOpts,
    disagreements: [],
    nextQuestion: '你更想优先「扩展内容（关卡/玩法）」还是「打磨体验与观感」？',
    roleSummaries: ROLE_DEFS.map((d) => ({ role: d.name, verdict: '规则引擎基于验收数据生成（AI 暂不可用）' })),
  }, { project, id, trigger, focus, model: null, source: 'heuristic-fallback', roleResults: [], facts });
}

function fallbackOptionPrompt(project, o) {
  return `【小宝引擎 · 方案：${o.title}】\n工程：${project.title || project.name}（${project.dir}）\n目标：${o.oneLiner || o.title}\n为什么做：${o.whyNow || ''}\n步骤：${(o.plan && o.plan.length ? o.plan : ['先检查现状', '实施改动', '验证']).join('；')}\n验收：game_build + game_check 通过（不跳过浏览器与审计），汇报改动与证据。`;
}

/* ------------------------------ 主入口 ------------------------------ */
export async function runDirector(ctx, { project, agent = null, route = null, focus = '', trigger = 'manual', signal = null } = {}) {
  const started = Date.now();
  const id = 'r' + new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const facts = collectFacts(project);
  const previous = recentReviewBrief(project);
  const reviewDir = path.join(project.dir, '.xiaobao', 'reviews');
  const runDir = path.join(reviewDir, id);
  fs.mkdirSync(runDir, { recursive: true });
  const chosenRoute = route || resolveRoute(ctx, agent);
  const canLlm = !!(chosenRoute && llmAvailable(ctx));
  const brief = compactFacts(facts, previous);
  const focusLine = focus ? `\n\n【本次评审重点】${focus}` : '';
  let roleResults = [];
  let rawProducer = null;
  let source = 'heuristic-fallback';
  let usedModel = null;
  const images = [];
  if (canLlm) {
    // 给美术/玩家角色附截图（模型支持多模态时才真的带上）
    try {
      for (const s of pickScreenshots(project, 2)) {
        const ref = await saveImageAttachment(ctx, s.path);
        if (ref) images.push({ attachment: ref, file: s.path });
      }
    } catch (e) { /* ignore */ }
    const factsText = JSON.stringify(brief);
    const rolePromises = ROLE_DEFS.map(async (def) => {
      const wantImages = (def.id === 'art' || def.id === 'player') ? images : [];
      const userText = [
        `项目事实（JSON，均来自工程真实数据）：\n${clip(factsText, 16000)}`,
        REVIEW_SCHEMA_HINT,
        focusLine,
        wantImages.length ? `附上 ${wantImages.length} 张最新游戏截图，请结合画面评审。` : '',
      ].filter(Boolean).join('\n\n');
      let out = await studioJson(ctx, { route: chosenRoute, system: def.system, userText, images: wantImages, maxTokens: 2300, effortMode: 'fast', signal }, { retry: true });
      if (!out.ok && wantImages.length) {
        // 图片可能导致失败：退回纯文本再试一次
        const textOnly = await studioJson(ctx, { route: chosenRoute, system: def.system, userText: userText + '\n（图片未能随消息发送，请基于文字与数据评审）', maxTokens: 2300, effortMode: 'fast', signal }, { retry: true });
        if (textOnly.ok) out = textOnly;
      }
      const rr = outputToRoleResult(def, out);
      try { fs.writeFileSync(path.join(runDir, 'role-' + def.id + '.json'), JSON.stringify({ id: rr.id, name: rr.name, ok: rr.ok, verdict: rr.verdict, findings: rr.findings, proposals: rr.proposals, error: rr.error, ms: rr.ms, raw: out.json || null, rawText: rr.rawText || clip(out.text || '', 6000) }, null, 2) + '\n'); } catch (e) { /* ignore */ }
      return rr;
    });
    roleResults = await Promise.all(rolePromises);
    usedModel = routeLabel(chosenRoute);
    const okRoles = roleResults.filter((r) => r.ok);
    if (okRoles.length >= 2) {
      const roleBlock = roleResults.map((r) => ({ role: r.name, ok: r.ok, verdict: r.verdict, findings: r.findings, proposals: r.proposals, ...(r.ok ? {} : { error: r.error }) }));
      const producerUser = [
        `项目事实（JSON）：\n${clip(JSON.stringify(brief), 15000)}`,
        `\n5 位角色的独立评审（JSON 数组）：\n${JSON.stringify(roleBlock)}`,
        focusLine,
        '\n请按你的角色（主理人/制作人）输出最终 JSON：不要重复角色原话，合并共识、点出分歧，给出 3–5 个排序后的可执行方案并推荐 1 个。每个方案必须带可直接发给实现 Agent 的 prompt。',
      ].join('\n\n');
      const pout = await studioJson(ctx, { route: chosenRoute, system: PRODUCER_SYSTEM, userText: producerUser, maxTokens: 4400, effortMode: 'fast', signal }, { retry: true });
      if (pout.ok && pout.json) {
        rawProducer = pout.json;
        source = 'multi-agent' + (okRoles.length < ROLE_DEFS.length ? '-partial' : '');
      } else {
        source = 'role-fallback';
      }
      try { fs.writeFileSync(path.join(runDir, 'producer-raw.json'), JSON.stringify({ ok: pout.ok, error: pout.error || null, ms: pout.ms || null, json: pout.json || null, text: pout.ok ? undefined : clip(pout.text || '', 8000) }, null, 2) + '\n'); } catch (e) { /* ignore */ }
    }
  }
  let review;
  if (rawProducer) {
    // 合并角色原始意见（若制作人没给全 roleSummaries）
    if (!Array.isArray(rawProducer.roleSummaries) || !rawProducer.roleSummaries.length) rawProducer.roleSummaries = roleResults.map((r) => ({ role: r.name, verdict: r.verdict }));
    review = normalizeReview(rawProducer, { project, id, trigger, focus, model: usedModel, source, roleResults, facts });
  } else if (roleResults.some((r) => r.ok)) {
    // 角色评审有了但制作人失败：用启发式方案 + 角色摘要
    const base = heuristicReview({ project, facts, id, trigger, focus });
    const roleBlock = roleResults.filter((r) => r.ok);
    const extra = [];
    for (const rr of roleBlock) for (const p of rr.proposals.slice(0, 2)) extra.push({ category: '玩法', title: p.title, oneLiner: p.why, whyNow: p.why, evidence: rr.findings.slice(0, 2).map((f) => f.issue), plan: p.how || [], effort: p.effort, impact: p.impact, risk: '', files: [], prompt: fallbackOptionPrompt(project, { title: p.title, oneLiner: p.why, whyNow: p.why, plan: p.how || [] }) });
    const merged = [...base.options, ...extra].slice(0, 5);
    review = normalizeReview({ ...base, options: merged, roleSummaries: roleBlock.map((r) => ({ role: r.name, verdict: r.verdict })), disagreements: [], headline: base.headline, assessment: base.assessment + '（注：制作人综合失败，方案由规则引擎 + 角色建议合并。）' }, { project, id, trigger, focus, model: usedModel, source: 'roles+heuristic', roleResults, facts });
    review.source = 'roles+heuristic';
  } else {
    review = heuristicReview({ project, facts, id, trigger, focus });
    review.source = 'heuristic-fallback';
    review.model = null;
    if (canLlm) {
      const errs = roleResults.map((r) => r.error).filter(Boolean).slice(0, 2);
      review.assessment = (review.assessment || '') + (errs.length ? `（AI 评审失败：${errs.join('；')}——已用验收数据生成方案）` : '');
    } else if (!chosenRoute) review.assessment = (review.assessment || '') + '（未配置模型：当前为规则引擎方案）';
  }
  review.ms = Date.now() - started;
  review.trigger = trigger || 'manual';
  review.focus = focus || '';
  review.projectId = project.id;
  review.projectTitle = project.title || project.name;
  review.projectDir = project.dir;
  review.engine = project.engine;
  review.genre = project.genre;
  review.roles = roleResults.map((r) => ({
    id: r.id, name: r.name, ok: r.ok, verdict: r.verdict, topFinding: r.topFinding, ms: r.ms, error: r.error,
    findings: (Array.isArray(r.findings) ? r.findings : []).slice(0, 4).map((f) => ({ issue: sanitizeString(f.issue, 220), evidence: sanitizeString(f.evidence, 160), severity: normSeverity(f.severity) })),
    proposals: (Array.isArray(r.proposals) ? r.proposals : []).slice(0, 2).map((p) => ({ title: sanitizeString(p.title, 80), why: sanitizeString(p.why, 240), effort: normEffort(p.effort), impact: normImpact(p.impact) })),
  }));
  review.factsDigest = {
    title: project.title, engine: project.engine, genre: project.genre, levels: project.levels,
    checks: facts.report ? (facts.report.checks || []).map((c) => c.name + ':' + c.status) : null,
    gates: facts.gates ? facts.gates.counts : null,
    bot: facts.report && facts.report.botBatch ? facts.report.botBatch.summary : null,
    levelStats: facts.levelStats || null,
    lastRun: facts.lastRun || null,
  };
  fs.writeFileSync(path.join(runDir, 'review.json'), JSON.stringify(review, null, 2) + '\n');
  fs.writeFileSync(path.join(reviewDir, 'latest.json'), JSON.stringify(review, null, 2) + '\n');
  fs.writeFileSync(path.join(reviewDir, 'latest.md'), renderReviewMarkdown(review));
  // 保留最近 12 次评审
  try {
    const dirs = fs.readdirSync(reviewDir).filter((f) => /^r\d/.test(f)).map((f) => ({ f, t: fs.statSync(path.join(reviewDir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const d of dirs.slice(12)) fs.rmSync(path.join(reviewDir, d.f), { recursive: true, force: true });
  } catch (e) { /* ignore */ }
  return review;
}

export function renderReviewMarkdown(review) {
  const L = [];
  L.push(`# AI 开发引导 · ${review.projectTitle} · ${review.id}`);
  L.push('');
  L.push(`> 触发：${review.trigger} · 来源：${review.source} · 模型：${review.model || '规则引擎'} · 用时 ${(review.ms / 1000).toFixed(1)}s · ${review.createdAt}`);
  L.push('');
  L.push(`## 现状判断：${review.headline}`);
  L.push('');
  L.push(review.assessment || '');
  L.push('');
  if (review.strengths.length) { L.push('### 做得好的'); for (const s of review.strengths) L.push('- ' + s); L.push(''); }
  if (review.problems.length) { L.push('### 现在的问题'); for (const p of review.problems) L.push(`- [${p.severity}] ${p.problem}${p.evidence ? '（' + p.evidence + '）' : ''}`); L.push(''); }
  L.push('## 下一步方案');
  review.options.forEach((o) => {
    L.push('');
    L.push(`### ${o.rank}. ${o.recommended ? '⭐ ' : ''}${o.title}（${o.category} · 成本 ${o.effort} · 影响 ${o.impact}）`);
    L.push('');
    if (o.oneLiner) L.push(`**一句话**：${o.oneLiner}`);
    if (o.whyNow) L.push(`**为什么现在做**：${o.whyNow}`);
    if (o.evidence.length) L.push(`**依据**：${o.evidence.join('；')}`);
    if (o.plan.length) { L.push('**步骤**：'); o.plan.forEach((p, i) => L.push(`${i + 1}. ${p}`)); }
    if (o.files.length) L.push(`**可能涉及**：${o.files.join('、')}`);
    if (o.risk) L.push(`**风险**：${o.risk}`);
    L.push('');
    L.push('```text');
    L.push(o.prompt || '');
    L.push('```');
  });
  if (review.disagreements && review.disagreements.length) {
    L.push('', '## 角色分歧与取舍');
    for (const d of review.disagreements) { L.push(`### ${d.topic}`); for (const v of d.views) L.push(`- **${v.role}**：${v.stance}`); }
  }
  if (review.roleSummaries && review.roleSummaries.length) {
    L.push('', '## 各角色一句话意见');
    for (const r of review.roleSummaries) L.push(`- **${r.role}**：${r.verdict}`);
  }
  if (review.nextQuestion) L.push('', '## 需要你拍板', '', review.nextQuestion);
  return L.join('\n') + '\n';
}

/** 读取最近评审（无则 null）。 */
export function readLatestReview(project) {
  try { return JSON.parse(fs.readFileSync(path.join(project.dir, '.xiaobao', 'reviews', 'latest.json'), 'utf8')); } catch (e) { return null; }
}
export function readReview(project, id) {
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return readLatestReview(project);
  try { return JSON.parse(fs.readFileSync(path.join(project.dir, '.xiaobao', 'reviews', id, 'review.json'), 'utf8')); } catch (e) { return readLatestReview(project); }
}
export function listReviews(project, limit = 10) {
  const dir = path.join(project.dir, '.xiaobao', 'reviews');
  try {
    return fs.readdirSync(dir).filter((f) => /^r\d/.test(f)).map((f) => { try { const j = JSON.parse(fs.readFileSync(path.join(dir, f, 'review.json'), 'utf8')); return { id: j.id, createdAt: j.createdAt, headline: j.headline, trigger: j.trigger, source: j.source, options: (j.options || []).length }; } catch (e) { return null; } }).filter(Boolean).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, limit);
  } catch (e) { return []; }
}
