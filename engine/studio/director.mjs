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
import { buildGuide } from './guide.mjs';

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
  '2) 给出「接下来最值得做的 3–5 个方案」，按优先级排序，明确推荐 1 个（recommended=true）。读者可能是第一次做游戏的人：标题、一句话、步骤都要用大白话，别用「验收门禁 / 退化解 / ROI / 闭环」等黑话（必须用就括号解释）；先讲清「做完这个，玩家/我会看到什么变化」；',
  '3) 方案必须具体可执行：至少覆盖「关卡/玩法内容」「体验/视觉/引导」「风险/质量/技术」三类中的不同方向（可合并，但不要 5 个都是美术）；',
  '4) 每个方案的 prompt 字段写成可以直接发给实现 Agent 的完整中文指令（包含：工程路径/目标/具体步骤/涉及文件或关卡/验收标准：game_build + game_check 通过且不跳过浏览器与审计），不要写“你来决定”之类的空话；',
  '5) 证据必须来自事实（数字、关卡号、门禁 ID、审计项），不要编造；数据不足时在方案里先补数据/先验证。',
  '6) 每个方案还要写：plain（一句大白话说明，≤60 字）、whatYouGet（做完玩家/你能得到什么，≤40 字）、time（大概要多久，如「15–30 分钟」）、doneWhen（做完怎么检查，一句可验证的大白话）；',
  '只输出一个 JSON 对象（不要 Markdown 代码块、不要解释）；文字精炼、确保 JSON 完整闭合。结构：',
  '{"headline":"一句现状判断（≤30字）","assessment":"完整思考（3–5 句大白话：第一句必须回答「我现在在第几步、整体怎么样」，再讲最关键的问题/机会、为什么这样排序；不要用黑话）","strengths":["..."],"problems":[{"problem":"...","evidence":"...","severity":"high|medium|low"}],"options":[{"category":"关卡|玩法|系统|美术|交互|引导|技术|质量|发布","title":"≤20字","oneLiner":"≤40字，大白话","plain":"大白话一句话（≤60字，具体会改变什么）","whyNow":"为什么是现在（1–2句大白话）","evidence":["引用事实"],"plan":["步骤1（大白话，具体到点哪里/改什么）","步骤2"],"whatYouGet":"做完能得到什么（≤40字，大白话）","time":"大概多久，如 15–30 分钟","doneWhen":"做完怎么检查（一句可验证的大白话）","effort":"S|M|L","impact":"high|medium|low","risk":"主要风险（大白话）","files":["可能涉及的路径或目录"],"prompt":"可直接发给实现 Agent 的完整指令","recommended":true}],"disagreements":[{"topic":"分歧点","views":[{"role":"角色名","stance":"立场"}],"takeaway":"制作人的取舍建议"}],"nextQuestion":"需要人拍板的一个问题","roleSummaries":[{"role":"角色名","verdict":"该角色的一句话判断"}]}',
].join('\n');

const REVIEW_SCHEMA_HINT = '注意：如果项目事实里没有关卡时长等数据，先基于可见数据判断，并建议先跑验收/仿真补齐；不要编造数字。';
const PLAIN_RULE = '\n\n【说人话】读者可能是第一次做游戏的人：用大白话、短句，别用「验收门禁 / 退化解 / ROI / 闭环 / 漏斗 / 留存钩子」这类黑话；如果非用不可，请在括号里用一句话解释。';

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
    plain: sanitizeString(o.plain || o.oneLiner || o.summary || '', 130),
    whatYouGet: sanitizeString(o.whatYouGet || o.benefit || o.expected || '', 100),
    time: sanitizeString(o.time || '', 28),
    doneWhen: sanitizeString(o.doneWhen || '', 180),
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
  for (const o of options) {
    if (!o.plain) o.plain = o.oneLiner || o.whyNow || o.title;
    if (!o.whatYouGet) o.whatYouGet = o.impact === 'high' ? '让游戏明显更好玩、更完整' : '让体验更顺一点';
    if (!o.time) o.time = o.effort === 'S' ? '10–20 分钟' : o.effort === 'M' ? '30–60 分钟' : '1–3 小时';
    if (!o.doneWhen) o.doneWhen = '重跑 game_check 通过，并在预览里亲眼确认效果。';
  }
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
  const review = {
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
  try { review.guide = buildGuide({ project, facts, focus, review }); } catch (e) { review.guide = null; }
  return review;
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
  const sim = r.sim || {};
  const visual = r.visual || null;
  const bot = r.botBatch || null;
  const audit = r.audit || null;
  const checks = r.checks || [];
  const delivery = r.delivery || {};
  const ls = facts.levelStats || null;
  const title = (facts.content && facts.content.title) || project.title || '这个游戏';
  const problems = [];
  const strengths = [];
  if (r.ok === false || delivery.status === 'fail') problems.push({ problem: '最近一次自检没通过', evidence: (r.failures || []).slice(0, 2).map((f) => (f.name || '') + (f.msg ? '：' + f.msg : '')).join('；') || 'check fail', severity: 'high' });
  if (delivery.status === 'incomplete') problems.push({ problem: '自检还有没跑完的项：' + ((delivery.missing || []).join('、') || '有未评估项'), evidence: '交付状态未完成', severity: 'high' });
  for (const c of checks) if (c.status === 'fail') problems.push({ problem: '检查项没通过：' + c.name, evidence: c.msg || c.name, severity: 'high' });
  if (visual && visual.issues && visual.issues.length) for (const it of visual.issues.slice(0, 3)) problems.push({ problem: '画面上可能有问题：' + (it.detail || it.type), evidence: (it.path || '') + ' · ' + (it.type || ''), severity: it.severity === 'fail' ? 'high' : 'medium' });
  if (bot && bot.anomalies) for (const a of bot.anomalies) if (a.severity === 'fail' || a.severity === 'warn') problems.push({ problem: '难度/策略提醒：' + a.detail, evidence: 'bot-batch: ' + a.type, severity: a.severity === 'fail' ? 'high' : 'medium' });
  if (audit && audit.status === 'fail') problems.push({ problem: '独立检查发现了问题', evidence: (audit.checks || []).filter((c) => c.status === 'fail').map((c) => c.id).join(',') || 'audit fail', severity: 'high' });
  if (!r || !r.runId) problems.push({ problem: '还没有最近一次自检报告', evidence: '没有机器人/浏览器验收数据', severity: 'medium' });
  if (sim && sim.wins != null && sim.total > 0 && sim.wins < sim.total) problems.push({ problem: `机器人有 ${sim.total - sim.wins} 关过不了（${sim.wins}/${sim.total}）`, evidence: '机器人逐关仿真', severity: 'high' });
  if (sim && sim.idleWins > 0) problems.push({ problem: '什么都不做居然也能过关（难度可能太松）', evidence: `不操作也能过 ${sim.idleWins}/${sim.idleTotal || sim.total} 关`, severity: 'high' });
  if (ls) {
    if (ls.avgSeconds != null && ls.avgSeconds < 20) problems.push({ problem: `每关平均只有 ${ls.avgSeconds} 秒，玩起来可能太短`, evidence: `关卡平均时长 ${ls.avgSeconds}s`, severity: 'medium' });
    if (ls.avgSeconds != null && ls.avgSeconds > 150) problems.push({ problem: `每关平均 ${ls.avgSeconds} 秒，玩起来可能有点拖`, evidence: `关卡平均时长 ${ls.avgSeconds}s`, severity: 'medium' });
    if (ls.maxSeconds != null && ls.minSeconds != null && ls.maxSeconds > Math.max(30, ls.minSeconds * 4)) problems.push({ problem: `关卡长短差得有点多（最短 ${ls.minSeconds}s / 最长 ${ls.maxSeconds}s）`, evidence: '关卡时长', severity: 'medium' });
  }
  if (r.ok && delivery.status === 'pass') strengths.push('最近一次自检全部通过，交付完整');
  if (sim.wins != null && sim.total > 0 && sim.wins === sim.total) strengths.push(`机器人 ${sim.wins}/${sim.total} 关全部通关`);
  if (bot && bot.ok) strengths.push(`多策略机器人通关率 ${Math.round((bot.summary && bot.summary.botWinRate || 0) * 100)}%，摆烂 ${Math.round((bot.summary && bot.summary.idleWinRate || 0) * 100)}%`);
  if (visual && visual.ok) strengths.push('视觉体检没有发现越界/裁切/低对比问题');
  if (audit && audit.status === 'pass') strengths.push('独立检查通过');
  if (!strengths.length) strengths.push('工程能构建、能运行（以现有证据为准）');

  const sortedProblems = problems.sort((a, b) => sevRank(a.severity) - sevRank(b.severity));
  const options = [];
  const addOpt = (o) => options.push({
    category: o.category || '玩法', title: o.title, oneLiner: o.oneLiner || '', plain: o.plain || o.oneLiner || '',
    whyNow: o.whyNow || '', evidence: o.evidence || [], plan: o.plan || [], effort: o.effort || 'M', impact: o.impact || 'medium',
    risk: o.risk || '', files: o.files || [], prompt: o.prompt || '', recommended: false,
    whatYouGet: o.whatYouGet || '', time: o.time || '', doneWhen: o.doneWhen || '',
  });
  const highProblems = sortedProblems.filter((p) => p.severity === 'high');
  const needCheck = !r || !r.runId;
  if (highProblems.length) {
    const pr = highProblems[0];
    addOpt({ category: '质量', title: '先把自检里没通过的那项修好', oneLiner: '把红字修掉，先让游戏能稳定地跑起来', plain: `自检发现「${pr.problem}」。先修好它，再考虑加内容或做新功能。`, whyNow: '自动检查已经把问题指出来了，先修它最省时间；带着红字继续加东西，问题只会越滚越大。', evidence: highProblems.slice(0, 3).map((p) => p.problem + '（' + p.evidence + '）'), plan: ['看懂失败的那一项：是哪条规则或哪个界面出错', '只做最小修复，先别动其他地方', '重新跑一次自检，看这一项是不是变绿了'], effort: 'S', impact: 'high', risk: '修的时候可能牵动别的检查，改完要整体回归一次', files: ['check 报告', 'production/GATES.md'], whatYouGet: '一张干净的验收报告，后面每一步都踩得稳', time: '10–30 分钟', doneWhen: '最近一次自检没有失败项；机器人和浏览器检查都通过', prompt: `请先修复《${title}》自检里没通过的那项：${pr.problem}（${pr.evidence}）。先定位原因、做最小修复，再跑 game_build + game_check（不要跳过浏览器和审计），确认通过后告诉我改了什么。` });
  }
  if (needCheck) {
    addOpt({ category: '质量', title: '先跑一次完整自检，拿到第一份体检报告', oneLiner: '让机器人把每关玩一遍，先看看哪一关会卡住', plain: '两分钟就能跑完：机器人逐关试玩、画面检查、单文件检查都会出结果。先有报告，后面所有建议才靠得住。', whyNow: `《${title}》还没有最近一次验收数据；再凭感觉猜问题容易走弯路。`, evidence: ['没有最近一次自检报告'], plan: ['点「重新构建并验收」，或调用 game_check', '看「机器人通关」和「没通过项」两行', '把失败项告诉 AI，马上开始修'], effort: 'S', impact: 'high', risk: '首次自检可能暴露一些之前没注意的问题，这是好事', files: ['check 报告'], whatYouGet: '一份真实体检报告：哪关卡住、哪项没过，一目了然', time: '2–5 分钟', doneWhen: '自检跑完并生成报告，没有未评估的必验项', prompt: `请先给《${title}》跑一次完整自检：game_build + game_check（含浏览器与审计），然后把「机器人逐关结果」和「没通过/没验的项」用 3 句大白话告诉我。` });
  }
  if (ls && ls.slowest && ls.slowest.length) {
    const slow = ls.slowest[0]; const fast = (ls.fastest || [])[0];
    addOpt({ category: '关卡', title: `把最拖的第 ${slow.id} 关调顺一点`, oneLiner: '那一关玩得最久，缩短一点节奏会更舒服', plain: `机器人玩第 ${slow.id} 关用了 ${slow.seconds} 秒，是现在最久的一关${fast ? `；最快的一关只要 ${fast.seconds} 秒` : ''}。只调这一关，别全动。`, whyNow: '一关太拖或者忽长忽短，玩家会在这里放下手机；先把最明显的那个起伏抹平。', evidence: [`第 ${slow.id} 关：${slow.seconds} 秒（最长）`, fast ? `第 ${fast.id} 关：${fast.seconds} 秒（最短）` : `平均 ${ls.avgSeconds} 秒`], plan: ['对照相邻关卡，看这一关多了哪些波次/障碍/目标', '只改这一关：减少一点波次或目标、或把时限调宽', '重跑自检：机器人还能全通，时长靠近平均'], effort: 'M', impact: 'high', risk: '调简单可能失去挑战；要确认机器人仍全通关、摆烂不过', files: ['关卡数据 / content'], whatYouGet: '每关都差不多 30–60 秒的舒服节奏，不容易在中途放弃', time: '20–40 分钟', doneWhen: '第 ' + slow.id + ' 关的机器人耗时靠近平均，且仍然通关', prompt: `请只调整《${title}》第 ${slow.id} 关的节奏（当前机器人用时 ${slow.seconds}s，平均 ${ls.avgSeconds}s）。看关卡数据，减一点波次或目标、或把时限调宽，再跑 game_check 确认机器人仍全通关。` });
  }
  if (sim.wins != null && sim.total > 0 && sim.wins < sim.total) {
    addOpt({ category: '玩法', title: '让机器人能通关剩下的关卡', oneLiner: '先确认每一关都有能走通的路', plain: `机器人现在只过了 ${sim.wins}/${sim.total} 关。通常不是机器人笨，而是目标太紧、时限太短或某个判定卡住了。`, whyNow: '机器人过不了，真人很可能也会遇到死局；先保证每一关都有一条走得通的路。', evidence: [`机器人 ${sim.wins}/${sim.total} 关通关`], plan: ['看自检里没通过的关卡号', '把那一关的目标/时限/障碍调松一点，或修判定', '重跑自检：机器人全通关、不操作仍过不了'], effort: 'M', impact: 'high', risk: '调太松可能变成「不玩也能过」；要用摆烂检查兜底', files: ['关卡数据 / content'], whatYouGet: '所有关卡都能通关，玩家不会被莫名其妙卡死', time: '15–40 分钟', doneWhen: `机器人 ${sim.total}/${sim.total} 关全部通关`, prompt: `请修好《${title}》里机器人过不了的关卡（当前 ${sim.wins}/${sim.total}）：查看失败关卡，调整目标/时限/障碍或判定，重跑自检直到机器人全通关且摆烂不过。` });
  }
  const needHelp = !(facts.content && facts.content.help && facts.content.help.goal && (facts.content.help.controls || []).length >= 2);
  if (needHelp) {
    addOpt({ category: '引导', title: '用三句话告诉新玩家怎么玩', oneLiner: '目标一句、操作两三条、技巧一句，第一次玩也不懵', plain: '在玩法页和第一关补一段很短的说明：① 赢/输的条件；② 怎么操作；③ 一个小技巧。用短句，不要长文。', whyNow: '第一次打开的人最怕「不知道该点哪」；补三句话，比再加十个功能更能留住人。', evidence: ['玩法说明不完整'], plan: ['写一句目标（赢会怎样、输会怎样）', '写 2–3 条操作（点哪里 / 按什么）', '写 1 条技巧；放到玩法页与第一关的提示里'], effort: 'S', impact: 'medium', risk: '提示太多会打扰老玩家；第一关只留 1 句', files: ['content 的 help', '第一关提示'], whatYouGet: '新玩家 30 秒内知道怎么开始，不用瞎点', time: '10–20 分钟', doneWhen: '玩法页能看到目标、至少 2 条操作和 1 条技巧', prompt: `请为《${title}》补一段大白话的玩法说明（目标 1 句、操作 2–3 条、技巧 1 条），放进 content.help 与玩法页，并在第一关给一句短提示；然后跑 game_check。` });
  }
  if (!(facts.videos && facts.videos.length)) {
    addOpt({ category: '发布', title: '录 8 秒自动演示，看看真正的手感', oneLiner: '用录屏检查动效和节奏，也顺便得到分享素材', plain: '静态截图看不到「动起来顺不顺」。录一段 8 秒的自动演示，看完你会更容易发现哪里卡、哪里爽。', whyNow: '目前还没有游戏视频；很多手感问题只有在动起来时才看得出来。', evidence: ['还没有演示视频'], plan: ['用 game_video 录 8 秒自动演示（挑最典型的一关）', '看一遍，记下 2–3 个最不自然的地方', '修最影响体验的一处；视频可以在发布时直接用'], effort: 'S', impact: 'medium', risk: '录屏会把问题暴露出来，需要留一点修复时间', files: ['videos/'], whatYouGet: '一段能直接给朋友看的 8 秒演示，还能顺手发现手感问题', time: '10–20 分钟', doneWhen: '有一段可播放的 8 秒演示视频，并且看过一遍', prompt: `请用 game_video 给《${title}》录一段 8 秒自动演示（选典型关卡），看一遍并说说最不自然的 1–2 处，然后修最明显的那一处。` });
  }
  if (ls && ls.avgSeconds != null && ls.avgSeconds < 25) {
    addOpt({ category: '关卡', title: '再加 4 关，把流程做长一点', oneLiner: '现有玩法挺好，但还没玩够就结束了', plain: `现在平均每关只有 ${ls.avgSeconds} 秒。再加 4 关左右、按难度分一下章节，会让人有「越玩越强」的感觉。`, whyNow: '内容量少，玩家还没喜欢上就玩完了；加关卡是最直接的内容扩充。', evidence: [`当前 ${project.levels || '?'} 关 / 平均 ${ls.avgSeconds}s`], plan: ['规划 4 个新关卡，难度平缓上升', '每 2–4 关尝试一个新组合或新障碍', '跑自检，确认机器人全部通关、摆烂不过'], effort: 'M', impact: 'high', risk: '新关可能破坏节奏或引入死局，要逐关验证', files: ['关卡数据 / content'], whatYouGet: '多出 4 关可玩的内容，流程更完整', time: '20–40 分钟', doneWhen: '新增 4 关，机器人全部通关，平均时长不下降太多', prompt: `请为《${title}》再加 4 关（id 连续、难度平缓上升），并跑自检确认机器人全通关、摆烂不过。` });
  }
  if (sim.wins === sim.total && sim.total > 0) {
    addOpt({ category: '美术', title: '打磨第一眼：标题、主按钮和 HUD 更清楚', oneLiner: '让标题页 3 秒内显得更像一款完整的游戏', plain: '挑最扎眼的 1–2 处改：标题够不够大、主按钮是否一眼能找到、数字/文字在小屏上是否清楚。只改最明显的一处，改完对比截图。', whyNow: '玩法已经能跑通，玩家第一眼看到的就是标题页和 HUD；清晰、有主次很加分。', evidence: [visual && visual.ok ? '视觉体检通过' : '还没有通过视觉体检', facts.shots && facts.shots.length ? '已有截图' : '还没有截图'], plan: ['看最新截图，列出 3 个最影响观感的点', '只改最扎眼的 1 处（字号层级 / 主次 / 留白）', '重新截图对比，并重跑自检'], effort: 'M', impact: 'medium', risk: '装饰过头会影响可读性；保持对比与触控尺寸', files: ['视图 / 样式代码'], whatYouGet: '第一眼更专业、更像完整作品，截图也更拿得出手', time: '20–40 分钟', doneWhen: '标题、主按钮、关键数字一眼能看清；新截图明显更顺眼', prompt: `请为《${title}》做一轮首屏与 HUD 观感打磨：看最新截图，统一标题/主按钮/数字的字号层级，只改最扎眼的 1–2 处，保证对比度与触控尺寸，重跑 game_check 并对比截图。` });
  }
  const picked = []; const seenCat = new Set();
  for (const o of options) {
    if (picked.length >= 5) break;
    if (picked.length >= 3 && seenCat.has(o.category)) continue;
    seenCat.add(o.category); picked.push(o);
  }
  const finalOpts = picked.slice(0, 5).map((o, i) => ({ ...o, id: 'opt-' + (i + 1), rank: i + 1, recommended: i === 0 }));
  const g = buildGuide({ project, facts, focus });
  const headline = g.nextStep ? g.nextStep.title.slice(0, 28) : (highProblems.length ? '先清掉卡住的问题，再谈扩展' : '基础已通，下一步做体验与内容深度');
  const assessment = `${g.summary} ${sortedProblems.length ? '可能卡住的地方：' + sortedProblems.slice(0, 3).map((p) => p.problem).join('；') + '。' : '目前没有发现硬伤。'}下面的方案按「最值得先做」排好序了，照着第 1 个开始就行。`;
  return normalizeReview({
    headline,
    assessment,
    strengths: strengths.slice(0, 5),
    problems: sortedProblems.slice(0, 6),
    options: finalOpts,
    disagreements: [],
    nextQuestion: '你更想先「让游戏更稳、更好玩」，还是「多做一些关卡内容」？',
    roleSummaries: ROLE_DEFS.map((d) => ({ role: d.name, verdict: '规则引擎根据真实验收数据生成（AI 暂时不可用）' })),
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
  // 先用确定性模型算好「你现在在哪一步 / 下一步」→ 注入 prompt，避免模型自己乱猜步数
  let preGuide = null;
  try { preGuide = buildGuide({ project, facts, focus }); } catch (e) { preGuide = null; }
  const guideLine = preGuide ? `\n\n【系统依据真实事实算好的「现在在这里」，请与它保持一致（不要自行改步数）】\n${JSON.stringify({ stage: preGuide.stage.headline, stageDetail: preGuide.stage.detail, progress: preGuide.progress, scores: preGuide.scores.map((x) => ({ label: x.label, status: x.status, plain: x.plain })), nextStep: preGuide.nextStep.title, nextStepPlain: preGuide.nextStep.plain })}` : '';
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
        guideLine,
        focusLine,
        wantImages.length ? `附上 ${wantImages.length} 张最新游戏截图，请结合画面评审。` : '',
      ].filter(Boolean).join('\n\n');
      let out = await studioJson(ctx, { route: chosenRoute, system: def.system + PLAIN_RULE, userText, images: wantImages, maxTokens: 2300, effortMode: 'fast', signal }, { retry: true });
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
        guideLine,
        focusLine,
        '\n请按你的角色（主理人/制作人）输出最终 JSON：不要重复角色原话，合并共识、点出分歧，给出 3–5 个排序后的可执行方案并推荐 1 个。每个方案必须带可直接发给实现 Agent 的 prompt。assessment 第一句必须与上面「现在在这里」的步数/阶段一致；每个方案必须有 plain / whatYouGet / time / doneWhen，用大白话。',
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
