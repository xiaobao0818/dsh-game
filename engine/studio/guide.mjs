/* =========================================================================
 * engine/studio/guide.mjs —— 「开发向导 2.0」确定性全流程模型（v2.5）
 *
 * 给第一次做游戏的人看的「现在在哪、整体怎么样、下一步做什么」：
 *   - stages  7 步全流程，每步有 plain 解释 / 当前做到哪 / 证据
 *   - scores  6 个维度全流程体检（好 / 还行 / 待办 / 还没验）
 *   - nextStep 「现在最值得做的一件小事」：为什么、怎么做、做完怎么检查、大概多久
 *   - terms   人话词典：把评审里出现的术语翻译成人话
 * 纯函数：只依据工程真实事实（facts），不调用模型、不编造数据。
 * ========================================================================= */

const STAGE_DEFS = [
  { id: 'idea', name: '想清楚要做什么', plain: '用一句话说清：什么玩法、给谁玩、在手机还是电脑上玩。' },
  { id: 'prototype', name: '做出能玩的第一版', plain: '能开始、能玩一关、能结算输赢——先让核心玩法跑起来。' },
  { id: 'content', name: '做够可玩的关卡', plain: '关卡数量、章节、难度一起慢慢加上去，让人有得玩、有得追。' },
  { id: 'feel', name: '打磨手感和画面', plain: '第一眼好不好看、按钮好不好点、操作反馈爽不爽、手机小屏会不会挤。' },
  { id: 'onboard', name: '让新玩家一学就会', plain: '第一次打开的人，30 秒内知道该点哪里、要做什么、怎么算赢。' },
  { id: 'test', name: '试玩、找问题、修问题', plain: '让机器人和真人都玩一遍，把卡住、报错、太简单/太难的地方修掉。' },
  { id: 'release', name: '整理上线、准备发布', plain: '把说明、清单、打包产物、截图视频整理好，确认可以发出去。' },
];

const GLOSSARY = [
  { term: '基因', plain: '游戏玩法的「模板」，比如跑酷、塔防、打砖块；选一个基因，引擎就会生成对应玩法。' },
  { term: '机器人通关', plain: '引擎里的 AI 自动把每一关玩一遍。它能通关，说明关卡至少不是死局。' },
  { term: '自检', plain: '自动做的体检：数据对不对、机器人能不能通关、画面报不报错、单文件能不能打开。' },
  { term: '验收门禁', plain: '发布前必须过的检查清单。全绿 = 可以发布；黄灯 = 注意；灰灯 = 还没验。' },
  { term: '多智能体评审', plain: '让 5 个不同视角的 AI 分别当关卡策划、数值、玩家、美术、QA，各说各的判断，再由主理人总结。' },
  { term: '选区修改', plain: '在预览画面上框一块区域，直接告诉 AI「把这里改一下」。' },
  { term: 'WebGL 3D', plain: '浏览器里直接跑真 3D 画面的技术，不用装插件；本引擎的 3D 跑酷、穿环、叠叠高都是这么做的。' },
];

function num(v, d = 0) { const n = Number(v); return Number.isFinite(n) ? n : d; }
function has(arr) { return Array.isArray(arr) && arr.length > 0; }

export function buildGuide({ project = {}, facts = {}, focus = '', review = null } = {}) {
  const rep = facts.report || {};
  const checks = Array.isArray(rep.checks) ? rep.checks : [];
  const sim = rep.sim || {};
  const delivery = rep.delivery || {};
  const content = facts.content || {};
  const help = content.help || null;
  const gates = facts.gates || { counts: {}, nonPass: [] };
  const gateCounts = gates.counts || {};
  const nonPass = Array.isArray(gates.nonPass) ? gates.nonPass : [];
  const gateFails = nonPass.filter((g) => g && g.status === 'fail').length;
  const gatePending = nonPass.filter((g) => g && (g.status === 'warn' || g.status === 'unevaluated' || g.status === 'manual')).length;
  const shots = Array.isArray(facts.shots) ? facts.shots : [];
  const videos = Array.isArray(facts.videos) ? facts.videos : [];
  const levelCount = num(content.levelCount != null ? content.levelCount : project.levels, 0);
  const chapters = Array.isArray(content.chapters) ? content.chapters.length : 0;
  const title = content.title || project.title || project.name || '这个游戏';
  const genre = content.genre || project.genre || '游戏';
  const hasRep = !!(rep.runId || checks.length || rep.startedAt || rep.endedAt);
  const checkFails = checks.filter((c) => c && c.status === 'fail');
  const wins = num(sim.wins, 0), total = num(sim.total, 0);
  const simAll = total > 0 && wins === total;
  const idleWins = num(sim.idleWins, 0), idleTotal = num(sim.idleTotal, total);
  const highIssue = (rep.failures || []).length > 0 || checkFails.length > 0 || delivery.status === 'fail';
  const deliveryPass = delivery.status === 'pass';
  const visual = rep.visual || null;
  const visualOk = !!(visual && visual.ok === true);
  const helpHas = !!(help && (help.goal || (help.controls && help.controls.length)));
  const helpGood = !!(help && help.goal && Array.isArray(help.controls) && help.controls.length >= 2 && Array.isArray(help.tips) && help.tips.length >= 1);
  const chaptersGood = chapters >= 2;
  const levelsGood = levelCount >= 8 && chaptersGood;
  const releaseGood = deliveryPass && gateFails === 0;
  const audit = rep.audit || null;
  const bot = rep.botBatch || null;

  const evidence = {
    sim: total ? `机器人 ${wins}/${total} 关通关${idleWins ? `，不操作也能过 ${idleWins} 关` : ''}` : '',
    checks: checks.length ? `自检 ${checks.filter((c) => c.status === 'pass').length} 通过${checkFails.length ? ' / ' + checkFails.length + ' 未通过' : ''}` : '',
    delivery: delivery.status ? `交付状态：${delivery.status === 'pass' ? '完整通过' : delivery.status === 'fail' ? '有失败' : '未完成'}` : '',
    gates: gateCounts.pass != null ? `验收门禁 ${gateCounts.pass || 0} 项通过${gatePending ? ' / ' + gatePending + ' 项待确认' : ''}` : '',
    levels: levelCount ? `${levelCount} 关 · ${chapters || 1} 章` : '',
    help: helpGood ? '目标 + 操作 + 技巧都写了' : helpHas ? '写了部分玩法说明' : '还没写玩法说明',
    visual: visualOk ? '视觉清单通过，有截图' : (shots.length ? '已有截图，还没做视觉体检' : '还没有截图'),
    audit: audit && audit.status ? `独立审计：${audit.status}` : '尚未做独立审计',
    bot: bot && bot.ok ? `多策略机器人：通关率 ${Math.round((bot.summary && bot.summary.botWinRate || 0) * 100)}%` : '',
  };

  /* ---------------- 7 步流程 ---------------- */
  const stageInfo = (id) => {
    switch (id) {
      case 'idea': {
        const done = levelCount > 0 && !!title;
        return { status: done ? 'done' : 'doing', detail: done ? `已经定下「${title}」：${genre} 玩法，${levelCount} 关。` : '还没有确定玩法与关卡内容。', evidence: `${genre} · ${levelCount} 关` };
      }
      case 'prototype': {
        if (simAll) return { status: 'done', detail: `机器人能从第 1 关一路玩到结算（${wins}/${total} 关）；基础循环跑通了。`, evidence: evidence.sim };
        if (hasRep) return { status: 'doing', detail: `已经能跑，但机器人还有 ${Math.max(0, total - wins)} 关过不了；先把核心玩法和判定弄顺。`, evidence: evidence.sim || evidence.checks };
        return { status: 'doing', detail: '还没有跑过一次完整自检；先让游戏能开始、能通关、能结算。', evidence: '还没有自检报告' };
      }
      case 'content': {
        if (levelsGood) return { status: 'done', detail: `已经有 ${levelCount} 关、${chapters} 个章节，够玩一阵子。`, evidence: evidence.levels };
        if (levelCount >= 6) return { status: 'doing', detail: `现在 ${levelCount} 关；再多做几关、分成 2–3 章，会更有「越玩越强」的感觉。`, evidence: evidence.levels };
        return { status: 'todo', detail: '关卡还少；先把关卡补到 8 关左右，并试着分出章节。', evidence: evidence.levels || '内容很少' };
      }
      case 'feel': {
        if (visualOk && shots.length) return { status: 'done', detail: '视觉清单通过、也有截图；至少第一眼和 HUD 没有明显硬伤（还能继续打磨）。', evidence: evidence.visual };
        if (shots.length) return { status: 'doing', detail: '有截图了，但还没跑视觉体检或还没过关；建议先打开预览，自己看一眼第一关。', evidence: evidence.visual };
        return { status: 'todo', detail: '还没有可看的画面证据；先构建并截一张第一关的图。', evidence: '没有截图' };
      }
      case 'onboard': {
        if (helpGood) return { status: 'done', detail: `玩法说明写清了目标、${(help.controls || []).length} 条操作和技巧，新玩家能照着上手。`, evidence: evidence.help };
        if (helpHas) return { status: 'doing', detail: '有了一部分说明，但还不够完整；补一句「要做什么」和 2–3 条操作。', evidence: evidence.help };
        return { status: 'todo', detail: '还没有给新玩家写「怎么玩」；第一关至少要让人知道要点哪里。', evidence: evidence.help };
      }
      case 'test': {
        if (hasRep && deliveryPass && checkFails.length === 0 && !highIssue) return { status: 'done', detail: `最近一次自检全部通过（${evidence.checks}）${evidence.bot ? '，' + evidence.bot : ''}。`, evidence: evidence.checks };
        if (hasRep) return { status: 'doing', detail: `已经有自检报告，但还有 ${checkFails.length || (rep.failures || []).length || 1} 项需要处理或没验完。`, evidence: evidence.checks || evidence.delivery };
        return { status: 'todo', detail: '还没做过完整自检；先跑一次 game_check，把机器人、画面、单文件都验一遍。', evidence: '没有自检报告' };
      }
      case 'release':
      default: {
        if (releaseGood) return { status: gatePending ? 'doing' : 'done', detail: gatePending ? `发布清单主体通过，还有 ${gatePending} 项待确认（人工/待评估），发之前过一遍。` : '验收门禁全绿，交付物完整；可以准备发布或分享给朋友试玩了。', evidence: evidence.gates || evidence.delivery };
        if (deliveryPass) return { status: 'doing', detail: '主体交付通过了，但发布门禁还有没处理的项目；再收个尾。', evidence: evidence.gates || evidence.delivery };
        return { status: 'todo', detail: '还没达到可发布状态；先把自检跑绿，再整理说明和发布清单。', evidence: evidence.gates || evidence.delivery || '没有验收数据' };
      }
    }
  };

  let currentFound = false;
  const stages = STAGE_DEFS.map((d, i) => {
    const info = stageInfo(d.id);
    let status = info.status;
    let current = false;
    if (!currentFound && status !== 'done') { current = true; currentFound = true; status = status === 'todo' ? 'todo' : 'doing'; }
    return { id: d.id, index: i + 1, name: d.name, plain: d.plain, status, current, detail: info.detail, evidence: info.evidence || '' };
  });
  if (!currentFound && stages.length) { stages[stages.length - 1].current = true; }
  const cur = stages.find((s) => s.current) || stages[0];
  const doneCount = stages.filter((s) => s.status === 'done').length;
  const stage = {
    id: cur.id, index: cur.index, total: stages.length, name: cur.name, plain: cur.plain,
    detail: cur.detail, evidence: cur.evidence, completed: !currentFound,
    headline: currentFound ? `你正在第 ${cur.index} 步：${cur.name}` : '你走完了一轮完整的游戏制作流程',
  };

  /* ---------------- 全流程体检（6 个维度，用大白话） ---------------- */
  const scores = [];
  scores.push({
    key: 'playable', label: '能顺利玩完吗', icon: 'gamepad',
    status: simAll ? 'good' : (total > 0 ? 'ok' : 'unknown'),
    plain: simAll ? `能。机器人 ${wins}/${total} 关全部通关，核心玩法是通的。` : (total > 0 ? `还不行：机器人只过了 ${wins}/${total} 关，有 ${Math.max(0, total - wins)} 关会卡住。` : '还没验证。跑一次自检，让机器人把每关玩一遍最直接。'),
    evidence: evidence.sim || '还没有自检报告',
  });
  scores.push({
    key: 'content', label: '内容够玩吗', icon: 'layers',
    status: levelsGood ? 'good' : (levelCount >= 6 ? 'ok' : 'todo'),
    plain: levelsGood ? `有 ${levelCount} 关、${chapters} 章，数量够撑起第一轮体验。` : (levelCount >= 6 ? `有 ${levelCount} 关，能玩但还偏短；可以再补几关或分章节。` : `只有 ${levelCount || 0} 关，内容还比较少。`),
    evidence: evidence.levels || '关卡数未知',
  });
  scores.push({
    key: 'stable', label: '会不会报错卡住', icon: 'shield',
    status: highIssue ? 'todo' : (deliveryPass ? 'good' : (hasRep ? 'ok' : 'unknown')),
    plain: highIssue ? '还有没通过的检查项，先修它们，别急着加内容。' : (deliveryPass ? '最近一次自检没有失败项，能正常开始、切换和结算。' : (hasRep ? '自检还没全部跑完，有些项目没验证。' : '还没跑过自检；先跑一次最稳妥。')),
    evidence: [evidence.checks, evidence.delivery].filter(Boolean).join(' · ') || '没有自检报告',
  });
  scores.push({
    key: 'onboard', label: '新玩家看得懂吗', icon: 'helpCircle',
    status: helpGood ? 'good' : (helpHas ? 'ok' : 'todo'),
    plain: helpGood ? '玩法说明（目标 / 操作 / 技巧）已经齐了，第一次玩的人能照着上手。' : (helpHas ? '有玩法说明但不够完整，补一句「要做什么」和几条操作会更稳。' : '还没有「怎么玩」的说明；第一关一定要让人知道该点哪里。'),
    evidence: evidence.help,
  });
  scores.push({
    key: 'look', label: '第一眼好不好看', icon: 'palette',
    status: visualOk && shots.length ? 'good' : (shots.length ? 'ok' : 'unknown'),
    plain: visualOk ? '视觉体检通过，有截图可看；第一眼和 HUD 没有明显硬伤。' : (shots.length ? '已经有截图，但还没通过视觉体检；打开预览亲自看一眼最靠谱。' : '还没有看到画面证据；先构建并截图看看。'),
    evidence: evidence.visual,
  });
  scores.push({
    key: 'release', label: '离能发出去还差多少', icon: 'rocket',
    status: releaseGood ? (gatePending ? 'ok' : 'good') : (deliveryPass ? 'ok' : 'todo'),
    plain: releaseGood ? (gatePending ? `主体可以交付了；门禁还有 ${gatePending} 项需要人工确认或补验。` : '门禁全绿，可以准备发布 / 发给朋友试玩。') : (deliveryPass ? '主体通过了，但发布清单还有没收尾的项。' : '还没到发布那一步；先把自检和门禁跑绿。'),
    evidence: evidence.gates || evidence.delivery || '还没有验收数据',
  });

  /* ---------------- 下一步：只做一件事 ---------------- */
  const pj = project && project.dir ? project.dir : '';
  const mkPrompt = (titleText, body) => `请帮我优化《${title}》${pj ? '（工程：' + pj + '）' : ''}：${titleText}。\n${body}\n做完请跑 game_build + game_check（不要跳过浏览器与审计），并用 3 句话汇报：改了什么、验证结果、我还需要确认什么。`;
  const nextStep = (() => {
    const f = String(focus || '');
    if (facts.gaps?.length) {
      const gaps = facts.gaps.slice(0,6).join('、');
      return { id:'coverage',icon:'list',title:'先补齐资料里的玩法要求',plain:gaps,
        why:'这些内容还没有进入游戏，现有测试只能证明已实现的部分。',
        steps:['核对 design/game-spec.json 和资料原文','为未映射的数值补充关卡字段、规则和界面','验证这些改动确实影响操作结果，再刷新验收报告'],
        doneWhen:'每条要求都有实现位置和可复现的测试记录。',prompt:mkPrompt('完成未实现的资料要求',gaps) };
    }
    if (facts.design && !f && !hasRep) {
      const d=facts.design;
      return {id:'first-session',icon:'play',title:'先验证第一局',plain:d.firstPlay,why:d.decision,
        steps:[d.firstPlay,'观察'+d.playtestMetric,'在关卡编辑器对比两组参数，再跑 game_check'],
        doneWhen:'新玩家可以独立完成第一局，并能说清胜负原因。',prompt:mkPrompt('测试新手第一局',d.firstPlay+'。记录'+d.playtestMetric)};
    }
    if (f && /美术|画面|观感|UI|ui/.test(f)) return {
      id: 'look', icon: 'palette', title: '打开预览，给画面做一次「3 秒测试」',
      plain: '把游戏打开看 3 秒：第一眼是不是知道这是什么游戏？标题、按钮和 HUD 有没有挤在一起或看不清？先挑 1 个最扎眼的地方改。',
      why: `你这次想看「${f}」。看截图和视觉数据能发现一部分，但真正决定第一判断的是标题页和第一关的 3 秒。`,
      steps: ['打开右侧预览（或 game_preview 截图）', '盯住 3 秒：标题 / 主按钮 / 数字是否一眼看清', '只改 1 个最扎眼的地方，再重新截图对比'],
      doneWhen: '标题、主按钮、关键数字在手机小屏上也清楚、不重叠；新截图比旧截图明显更顺眼。',
      time: '15–30 分钟', prompt: mkPrompt('做一轮画面/首屏观感打磨', '先看最新截图与视觉清单，挑 3 个最影响第一眼的问题（标题、主按钮、HUD 层级），只改其中最扎眼的一个并截图对比。'),
    };
    if (f && /新手|引导|上手/.test(f)) return {
      id: 'onboard', icon: 'helpCircle', title: '让没玩过的人 30 秒内知道该做什么',
      plain: '检查标题页和第一关：有没有一句话告诉玩家「目标是什么」？第一个操作有没有出现在手指旁边？把大段说明改成 1–2 句短提示。',
      why: `你这次想看「${f}」。新手看不懂，后面做得再多也留不住人；先把第一分钟做顺。`,
      steps: ['打开标题页与第一关，问自己「我现在该点哪？」', '在操作发生的位置放 1 句短提示（目标 / 操作）', '更新玩法说明与提示，重跑自检并截图'],
      doneWhen: '第一次打开的人能在 30 秒内开始操作；玩法说明写清目标、操作与 1 条技巧。',
      time: '20–40 分钟', prompt: mkPrompt('优化新手引导与首局体验', '检查标题页与第一关是否在 30 秒内让人知道该做什么；在操作附近加一句短提示，完善玩法说明（目标/操作/技巧），跑 game_check 并截图。'),
    };
    if (f && /数值|平衡|难度|节奏/.test(f)) return {
      id: 'balance', icon: 'sliders', title: '看机器人每一关的用时，调最拖或最松的关',
      plain: simAll ? `机器人每关用时里，最短 ${sim.minSec != null ? sim.minSec : '?'}s、最长 ${sim.maxSec != null ? sim.maxSec : '?'}s。先调那关最拖的（或最简单的一关），让节奏顺下来。` : '还没完整的机器人逐关数据。先跑一次自检，再调最拖/最松的那关。',
      why: `你这次想看「${f}」。难度和节奏不能靠感觉，机器人用时 + 不操作能不能过是最便宜的温度计。`,
      steps: ['看最近一次自检的逐关用时与「不操作」结果', '只改 1 关：慢的减波次/目标，太松的加一点约束', '重跑自检，确认还全通关、摆烂不过'],
      doneWhen: '每关长短接近、曲线平缓；机器人全通关；什么都不做不会过关。',
      time: '20–40 分钟', prompt: mkPrompt('调一调节奏与难度', '查看逐关机器人用时与摆烂结果，找最拖/最松的一关，只调整那一关的配置并重跑自检。'),
    };
    if (f && /发布|上线|商店|风险/.test(f)) return {
      id: 'release', icon: 'rocket', title: '对着发布清单，把「没验过」的项补上',
      plain: gatePending ? `现在验收门禁还有 ${gatePending} 项是黄灯或还没验。发布前逐项确认一遍，比再改 10 个功能有用。` : '门禁都绿了：补一段 8 秒演示视频和 3 张截图，写 2 句给玩家看的介绍，就能发了。',
      why: `你这次想看「${f}」。发布前最大的风险不是不好玩，而是「以为弄好了，其实没验」。`,
      steps: ['打开 production/GATES.md，逐条看未通过的项', '能自动验的用 game_check / game_docs 重跑；要人看的一一打勾', '补一段 8 秒演示视频 + 3 张截图 + 2 句介绍'],
      doneWhen: 'GATES 里没有失败项；必验项都通过；有截图/视频/一句卖点。',
      time: '30–60 分钟', prompt: mkPrompt('补齐发布前检查', '打开 production/GATES.md 与最近 check 报告，逐条补齐待验项；生成演示视频与截图，确认发布清单没有红灯。'),
    };
    if (!hasRep) return {
      id: 'check', icon: 'shield', title: '先跑一次完整自检（让机器人先玩一遍）',
      plain: '花两三分钟，让引擎的机器人自己把每一关玩一遍，并检查画面有没有报错。它会告诉你最真实的第一份「体检报告」。',
      why: `《${title}》还没有最近一次验收数据，所有建议都只能靠猜；先拿到报告，后面的建议才可信。`,
      steps: ['点「重新构建并验收」或让我调用 game_check（不要跳过浏览器与审计）', '看「机器人通关」和「不通过项」两项', '把失败的那一项告诉我，我们马上改'],
      doneWhen: 'check 跑完并生成报告：机器人能逐关通关，浏览器与单文件检查没有失败项。',
      time: '2–5 分钟', prompt: mkPrompt('先跑一次完整自检', '运行 game_build 和 game_check（含浏览器与审计），把机器人逐关结果与失败项整理成 3 句给我。'),
    };
    if (checkFails.length || highIssue || delivery.status === 'fail') {
      const first = checkFails[0] || (rep.failures || [])[0] || null;
      const msg = first ? String(first.msg || first.message || first.name || '').slice(0, 90) : '';
      return {
        id: 'fix', icon: 'hammer', title: '先把自检里没通过的那项修好',
        plain: `最近一次自检有没通过的项${msg ? '：' + msg : ''}。先别加新东西——把这个修好，游戏才能稳定地往下做。`,
        why: '自动检查已经指出问题，先修它最省时间；带着红字继续加内容，问题会越滚越大。',
        steps: ['打开报告里失败的那一项，看清是哪条规则/哪个界面出错', '只做最小修复，不动其他内容', '再跑一次自检，确认这一项变绿'],
        doneWhen: '最近一次自检里没有 fail；浏览器、单文件与机器人检查都通过。',
        time: '10–30 分钟', prompt: mkPrompt('修复自检未通过项', `最近自检失败：${msg || '见报告'}。定位原因并做最小修复，然后重跑 game_check，确认通过。`),
      };
    }
    if (total > 0 && wins < total) return {
      id: 'sim', icon: 'gamepad', title: '让机器人能通关剩下的关卡',
      plain: `机器人现在只过了 ${wins}/${total} 关。先看是哪几关过不了——通常是目标太难、时限太短或某个判定卡住了。`,
      why: '机器人过不了，真实玩家大概率也会卡住甚至遇到死局；先让每关都有一条可行的通关路。',
      steps: ['看自检里没通过的关卡号', '把那一关的目标/时限/障碍调松一点，或修判定', '重跑自检，确认 100% 通关、不操作仍过不了'],
      doneWhen: `机器人 ${total}/${total} 关全部通关；不操作时不会通关。`,
      time: '15–40 分钟', prompt: mkPrompt('让机器人通关所有关卡', `当前机器人只过 ${wins}/${total} 关。查看失败关卡，调整那几关的目标/时限/难度或修判定，重跑自检直到全部通关且摆烂不过。`),
    };
    if (!helpGood) return {
      id: 'onboard', icon: 'helpCircle', title: '用三句话说清怎么玩：目标、操作、技巧',
      plain: '给新玩家补一小段「怎么玩」：① 要做什么；② 怎么操作（2–3 条）；③ 一个小技巧。写短句，放在玩法页和第一关。',
      why: `现在玩法说明${helpHas ? '还不完整' : '还没有'}；第一次玩的人最容易「不知道该点哪」而离开。`,
      steps: ['写一句目标：赢了会怎样、输了会怎样', '写 2–3 条操作：点哪里、按什么、能做什么', '写 1 条小技巧，并把它们放进 content.help 与玩法页'],
      doneWhen: 'content.help 里有 goal + ≥2 条 controls + ≥1 条 tips，玩法页能看到。',
      time: '10–20 分钟', prompt: mkPrompt('补全新手玩法说明', '在 content 的 help 里补一段大白话：目标一句话、2–3 条操作、1 条技巧；并在第一关给一处短提示。'),
    };
    if (!levelsGood) return {
      id: 'content', icon: 'layers', title: '再补 4 关，并分成 2–3 个章节',
      plain: `现在 ${levelCount} 关${chapters ? '、' + chapters + ' 章' : ''}。再加 4 关左右，并按「入门 / 进阶 / 挑战」分章，会让人明显感觉游戏变完整。`,
      why: '关卡数量少，玩家可能还没喜欢上就玩完了；加关卡是最直接的「内容变多」。',
      steps: ['在现有内容里规划 4 个新关卡，难度平缓上升', '每 2–4 关尝试 1 个新组合或新障碍', '跑自检确认机器人全部通关、摆烂不过'],
      doneWhen: `关卡 ≥ ${Math.max(8, levelCount + 4)} 关、至少 2 章；机器人全通关。`,
      time: '20–40 分钟', prompt: mkPrompt('扩充关卡与章节', `当前 ${levelCount} 关。请再加 4 关并分 2–3 章，难度平缓上升，跑自检确认机器人全通关、摆烂不过。`),
    };
    if (!visualOk) return {
      id: 'look', icon: 'palette', title: '打开预览，亲自看一眼第一关',
      plain: '自检数据过了，但「好不好看」还得用眼睛判断。看看标题页和第一关：字体、按钮、数字清不清楚？有没有重叠或被切掉？',
      why: '检查清单只能发现一部分画面问题；第一眼决定玩家愿不愿意继续。',
      steps: ['打开右侧预览 / 截图看标题页与第一关', '检查：标题、主按钮、HUD 数字是否一眼看清、不重叠', '只改最扎眼的 1 处，重跑自检并对比截图'],
      doneWhen: '标题、主按钮、关键数字在手机小屏上也清楚；视觉清单没有失败项。',
      time: '15–30 分钟', prompt: mkPrompt('做一轮首屏与 HUD 观感检查', '看标题页与第一关截图，找出 1–3 个最扎眼的问题并修最严重的一处，保证对比度与触控尺寸；重跑 check。'),
    };
    if (!gatePending && releaseGood) return {
      id: 'playtest', icon: 'users', title: '找 2–3 个没玩过的人试玩 5 分钟',
      plain: '把链接或预览发给朋友，什么都不解释，看他们第一下点哪里、在哪卡住。记下 3 个最常出现的问题，只改最影响体验的那一个。',
      why: '数据都绿了，但真人会不会觉得好玩、会不会懵，还得真人说了算。',
      steps: ['找 2–3 个没玩过的人，各玩 5 分钟', '只观察不解释，记下：第一下点哪 / 哪卡住 / 哪句没看懂', '挑出现最多的一条去改，再给下一个人试'],
      doneWhen: '至少 3 个人试过；能说出「他们卡在哪」并修掉最常见的那一处。',
      time: '30–60 分钟', prompt: mkPrompt('做一轮真人试玩', '整理 3 个没玩过的人的试玩反馈，重点记录第一分钟卡点；修最影响体验的一处并重跑 check。'),
    };
    return {
      id: 'polish', icon: 'sparkles', title: '把最常玩的那一关，做出一个让人记得住的瞬间',
      plain: '现在整体都通了。挑玩家玩得最多的那一关，在开头 / 收尾 / 关键操作加一个「哇」的瞬间：一句提示、一个特效或一个小惊喜。',
      why: '都做完之后，让人记住的往往不是功能多，而是某一个瞬间。',
      steps: ['看 preview 与录像，挑出最常被看到的那一关或一屏', '只加 1 个小心动：开场标题、过关彩蛋、连击特效或音效', '重跑自检，确认没有回归问题'],
      doneWhen: '有一个用户一眼能注意到的细节；自检仍全过。',
      time: '20–40 分钟', prompt: mkPrompt('给最常看到的一关加一个记忆点', '在标题页或第一关加一个「哇」瞬间（开场提示/过关彩蛋/连击特效），保持不破坏可读性与性能，重跑 check。'),
    };
  })();

  const progress = { done: doneCount, total: stages.length, percent: Math.round((doneCount / stages.length) * 100) };
  const summary = `《${title}》${simAll ? '能玩、机器人全通关' : (hasRep ? '能跑但还有关卡或检查没过' : '已经生成了内容，但还没跑过自检')}；${cur.completed ? '完整流程走完一轮' : '正处在「' + cur.name + '」'}。现在最值得做：${nextStep.title}。`;

  return {
    version: 3, design:facts.design || null, generatedAt: new Date().toISOString(),
    stage, stages, progress, scores,
    nextStep, terms: GLOSSARY,
    summary,
    facts: { wins, total, levelCount, chapters, helpGood, visualOk, deliveryPass, gatePending, gateFails },
    focus: focus || '',
  };
}

export const GUIDE_STAGES = STAGE_DEFS;
export const GUIDE_GLOSSARY = GLOSSARY;
