/* =========================================================================
 * engine/studio/prompts.mjs —— 发给 Agent 的「选区修改 / 方案执行」指令模板
 * 目标：让对话里的实现 Agent 拿到足够上下文（画面、命中元素、路径、验收要求），
 * 能一次做对；同时避免它重做无关内容或跳过验收。
 * ========================================================================= */

const ENGINE_LABEL = { html: 'HTML5 单文件', cocos: 'Cocos Creator 3.8 原生工程' };

function hitLine(hit) {
  if (!hit) return '未命中特定元素（按所选区域处理）';
  if (hit.kind === 'element') {
    const parts = [`节点 ${hit.path || hit.name || '?'}`];
    if (hit.label) parts.push(`文字「${hit.label}」`);
    if (hit.button) parts.push('可点击按钮');
    if (hit.engine === 'html') parts.push('HTML 画布按钮');
    if (hit.hitCount > 1) parts.push(`（共 ${hit.hitCount} 个候选，已取最上层/最小）`);
    return parts.join(' · ');
  }
  if (hit.kind === 'region') return '未命中按钮/文字节点，按所选区域处理' + (hit.rule ? `；当前规则摘要：${JSON.stringify(hit.rule).slice(0, 260)}` : '');
  return hit.note || '未命中特定元素';
}

export function buildSelectionPrompt({ project, selection, instruction }) {
  const hit = selection && selection.hit ? selection.hit : null;
  const st = (selection && selection.status) || {};
  const rect = (selection && selection.rect) || {};
  const px = selection && selection.pixel ? selection.pixel : null;
  const lines = [];
  lines.push('【小宝引擎 · 选区修改】');
  lines.push('我在实时预览里选中了画面的一块区域，请只针对这一块做修改。');
  lines.push('');
  lines.push(`- 工程：${project.title || project.name}（${ENGINE_LABEL[project.engine] || project.engine}${project.genre && project.genre !== 'unknown' ? ' · ' + project.genre : ''}）`);
  lines.push(`- 路径：${project.dir}`);
  lines.push(`- 画面：${st.sceneLabel || st.scene || '未知场景'}${st.levelName ? '（' + st.levelName + '）' : ''}${st.status ? ' · 状态 ' + st.status : ''}${st.paused ? ' · 已暂停' : ''}`);
  lines.push(`- 选区：视口归一化 x=${fmt(rect.x)} y=${fmt(rect.y)} w=${fmt(rect.w)} h=${fmt(rect.h)}${px ? `（约 ${px.w}×${px.h}px）` : ''}`);
  if (selection && selection.pngPath) lines.push(`- 截图：${selection.pngPath}（图片已附在本条消息里；也可以用 read_image 打开该文件）`);
  lines.push(`- 命中：${hitLine(hit)}`);
  lines.push(`- 我的修改要求：${instruction && String(instruction).trim() ? String(instruction).trim() : '（我只圈了这里，请先判断这里是什么/有什么体验或视觉问题，再给出并实施最合理的改进）'}`);
  lines.push('');
  lines.push('要求：');
  lines.push('1. 先看截图与相关源码，只改与选中区域/这条指令相关的部分；不要顺手重做无关玩法、数值或美术风格，保持现有手感与已通过的门禁。');
  if(project.genre==='original')lines.push('本工程为独立原创玩法。读取 design/game-spec.json 的 gameplay.original.source，按 docs/ORIGINAL.md 编写新源码，传给 game_spec 的 source，先 preview 再 update。保留需求测试，勿改 js/vendor 或 js/rules/original.js。');
  lines.push('2. 如果涉及关卡数值/规则参数（金币、血量、波次、目标、倍率等），走规格流程（改 design/game-spec.json 后 game_spec update），不要手改 content 里的生成字段；纯展示/文案/规则逻辑/绘制代码可以直接改对应源文件。');
  lines.push('3. 改完必须运行 game_build 与 game_check（不要跳过浏览器和审计），确认门禁通过；失败要修到通过或如实报告。');
  lines.push('4. 最后用 2–4 句总结：改了什么（文件/位置）、验收结果（runId / 门禁）、有什么需要我确认的取舍。');
  return lines.join('\n');
}

export function buildOptionPrompt({ project, option, review }) {
  const lines = [];
  lines.push(`【小宝引擎 · 采用下一步方案：${option.title || '未命名方案'}】`);
  lines.push('');
  lines.push(`- 工程：${project.title || project.name}（${ENGINE_LABEL[project.engine] || project.engine}${project.genre && project.genre !== 'unknown' ? ' · ' + project.genre : ''}）`);
  lines.push(`- 路径：${project.dir}`);
  lines.push(`- 来源：AI 开发引导${review && review.id ? '（评审 ' + review.id + '，' + (review.trigger || '手动') + '）' : ''}`);
  lines.push(`- 方案目标：${option.title || ''}${option.oneLiner ? ' — ' + option.oneLiner : ''}`);
  if (option.whyNow) lines.push(`- 为什么现在做：${option.whyNow}`);
  if (Array.isArray(option.evidence) && option.evidence.length) lines.push(`- 依据：${option.evidence.join('；')}`);
  if (Array.isArray(option.plan) && option.plan.length) {
    lines.push('- 建议执行步骤：');
    option.plan.slice(0, 6).forEach((p, i) => lines.push(`  ${i + 1}. ${p}`));
  }
  if (Array.isArray(option.files) && option.files.length) lines.push(`- 可能涉及：${option.files.join('、')}`);
  lines.push('');
  lines.push('要求：');
  lines.push('1. 按上面方案执行，但先核对当前工程实际状态；如果发现方案与现状不符，先修正方案再动手，并说明原因。');
  lines.push('2. 关卡/数值/规则参数改动走 game_spec update 流程；不要手改由规格生成的字段。');
  lines.push('3. 完成定义：改动落地 + game_build + game_check 通过（不跳过浏览器与审计）；若新增关卡，保持 id 连续、难度曲线平滑，并跑机器人逐关仿真。');
  lines.push('4. 最后总结：完成了什么、验证证据（runId / 门禁状态）、遗留取舍与下一步建议。');
  return lines.join('\n');
}

export function buildQuickEditGuard(project) {
  return [
    `你正在修改工程：${project.title || project.name}（${project.dir}）。`,
    '只允许给出「精确查找替换」编辑（find 必须在该文件里唯一出现）；不要重写整个文件，不要改构建产物/交付物/验收报告/规格生成字段。',
    '若指令要求修改关卡数值、规则参数或标题等由规格生成的字段，请在 edits 里只做安全的展示/代码改动，并在 needSpecUpdate=true + specHint 里说明应如何通过 game_spec update 处理；不要直接改 content 里的生成字段（否则 audit 会失败）。',
  ].join('\n');
}

function fmt(v) { return Number.isFinite(Number(v)) ? Math.round(Number(v) * 1000) / 1000 : '?'; }
