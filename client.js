/* =========================================================================
 * dsh-xiaobao-game-engine / client.js —— 小宝游戏引擎 · 实时工作台（DSH Web 客户端插件）
 *
 * 手写客户端模块（无构建）：右侧栏两个页面 + 会话顶栏「游戏」入口
 *   1) 游戏预览：实时 iframe 预览（HTML 源码直出 / Cocos 构建产物）+ 自动刷新；
 *      选区模式（悬停高亮元素、点击选中、拖拽框选）→ 选区卡片 → 发送给 AI / 放入输入框 /
 *      AI 直接修改；自动演示；录制演示视频 + AI 审片；工程切换；重新构建并验收。
 *   2) AI 引导：多智能体评审（5 角色 + 制作人）→ 现状判断 + 问题/亮点 + 3–5 个可执行方案；
 *      一键「采用并让 AI 执行」/「放入输入框」/「复制」；自动评审开关；手动聚焦重分析。
 *   3) 会话顶栏「游戏」按钮：打开工作台；检测到当前工作区有游戏工程时自动打开一次。
 *
 * 与 Host 的通道：
 *   - 回环预览服务（默认 127.0.0.1:57321–57348，客户端并行探测 /api/health 自动发现；
 *     探测不到再回退 /xb-game info 命令）——所有操作走 HTTP JSON，避免在对话里插入命令记录。
 *   - 预览壳页（同源包住游戏）通过 postMessage 提供命中测试 / 截图 / 自动演示 / 状态。
 *   - 发送给 Agent：Host 用 agent.followup 写入真实用户消息（可带选区截图附件）。
 * ========================================================================= */
window.__ModuleLoader__.load({
  id: 'dsh-xiaobao-game-engine',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback, useMemo } = React;

    const NS = 'xbGame';
    const TAB_ID_PREVIEW = 'dsh-xiaobao-game-engine/preview';
    const TAB_ID_GUIDE = 'dsh-xiaobao-game-engine/guide';
    const KIND_PREVIEW = 'xb-game-preview';
    const KIND_GUIDE = 'xb-game-guide';
    const PORT_START = 57321, PORT_COUNT = 28;
    const LS = {
      project: (sid) => 'xb.project.' + sid,
      seenReview: (sid) => 'xb.seenReview.' + sid,
      autoOpened: (sid) => 'xb.autoOpened.' + sid,
      device: (sid) => 'xb.device.' + sid,
    };
    const autoOpened = new Set();
    let _base = null;
    let _discovering = null;

    /* ============================== 文案（中/英） ============================== */
    const DICT = {
      zh: {
        'tab.preview': '游戏预览', 'tab.guide': 'AI 引导',
        'guide.previewDesc': '实时预览当前游戏；框选/点击画面区域，直接让 AI 修改。',
        'guide.guideDesc': '多智能体评审下一步开发方向，给出可执行方案并一键交给 AI。',
        'header.btn': '游戏', 'header.title': '打开小宝游戏工作台（实时预览 + AI 开发引导）',
        'header.autoOpened': '已打开游戏工作台',
        'common.refresh': '刷新', 'common.cancel': '取消', 'common.copy': '复制', 'common.copied': '已复制', 'common.retry': '重试',
        'common.close': '关闭', 'common.loading': '加载中…', 'common.details': '详情', 'common.hide': '收起',
        'common.recommended': '推荐', 'common.optional': '可选', 'common.working': '进行中…',
        'preview.select': '选区', 'preview.select.on': '退出选区', 'preview.auto': '自动演示', 'preview.auto.on': '停止演示',
        'preview.autoOff': '自动演示', 'preview.rebuild': '构建验收', 'preview.rebuildLong': '重新构建并验收',
        'preview.record': '录制', 'preview.video': '视频', 'preview.aiGuide': 'AI 引导',
        'preview.reload': '刷新预览', 'preview.device.auto': '自适应', 'preview.device.landscape': '横屏 16:9', 'preview.device.portrait': '竖屏 9:16',
        'preview.hint': '点击选中按钮/元素，或拖拽框选区域（Esc 退出）',
        'preview.hintHover': '点击选中 {name}；拖拽可框选任意区域',
        'preview.live': '实时', 'preview.stale': '源码有改动，预览仍是上次构建', 'preview.staleBtn': '重新构建并验收',
        'preview.notBuilt.title': '还没有可预览的构建', 'preview.notBuilt.desc': '这个 Cocos 工程尚未构建 Web 版本。运行 game_build，或点下面的按钮构建并验收。',
        'preview.notBuilt.btn': '重新构建并验收',
        'preview.noProject.title': '当前工作区还没有游戏工程', 'preview.noProject.desc': '让 AI 用一句话创建一个游戏，右侧就会实时出现预览与开发引导。',
        'preview.noProject.cta': '创建第一个游戏', 'preview.noProject.draft': '用小宝游戏引擎做一个游戏：',
        'preview.workspace': '工作区', 'preview.emptyGame': '游戏还在启动…', 'preview.gameError': '预览加载失败',
        'preview.retry': '重试', 'preview.reloadDone': '已刷新预览', 'preview.reloadAuto': '检测到更新，已自动刷新',
        'preview.status.auto': '自动演示中', 'preview.status.playing': '进行中', 'preview.status.won': '通关', 'preview.status.lost': '失败', 'preview.status.idle': '待开始',
        'preview.building': '正在构建并验收（含浏览器与审计，Cocos 约 1 分钟）…', 'preview.buildDone': '构建验收完成', 'preview.buildFail': '构建验收未通过',
        'preview.recording': '正在录制演示视频（{s} 秒）…', 'preview.recordingDesc': '录制真实游戏画面，完成后自动转 MP4 / GIF / 分镜',
        'preview.recordDone': '演示视频已生成', 'preview.recordFail': '视频录制失败', 'preview.recordMenu': '录制演示视频', 'preview.recordReviewOpt': '录完顺便做 AI 审片',
        'preview.video.title': '演示视频', 'preview.video.none': '还没有录制过演示视频', 'preview.video.noneDesc': '点「录制」生成一段真实游戏画面（默认 8 秒，机器人自动演示），可用于分享、发布与 AI 审片。',
        'preview.video.recordNow': '录制 8 秒演示', 'preview.video.aiReview': 'AI 审片', 'preview.video.reviewing': 'AI 正在审片…',
        'preview.video.openMp4': '打开 MP4', 'preview.video.openGif': '打开 GIF', 'preview.video.storyboard': '分镜', 'preview.video.reviewTitle': 'AI 审片意见',
        'preview.video.noReview': '还没有审片意见', 'preview.video.issues': '问题', 'preview.video.suggestions': '建议', 'preview.video.strengths': '亮点',
        'preview.video.verdict.keep': '保持', 'preview.video.verdict.polish': '打磨', 'preview.video.verdict.rework': '返工',
        'preview.video.reviewSource.heuristic': '规则引擎（AI 暂不可用）',
        'preview.newReview': '导师已更新建议', 'preview.viewGuide': '查看方案',
        'preview.quickResult': 'AI 已直接修改并通过验收', 'preview.quickFiles': '改动文件', 'preview.quickCheck': '验收',
        'preview.selectionTitle': '选区修改', 'preview.selectionRegion': '选区', 'preview.selectionHit': '命中', 'preview.selectionScene': '画面',
        'preview.selectionInstr': '想怎么改？例如：把这个按钮改得更醒目；把标题文字放大；配色再暖一点…',
        'preview.selectionSend': '发送给 AI 修改', 'preview.selectionSendHint': '发给对话里的 AI，带截图与上下文',
        'preview.selectionDraft': '放入输入框', 'preview.selectionQuick': 'AI 直接改', 'preview.selectionQuickHint': '代码构建模型直接改代码并自动验收（约 1 分钟，失败自动回滚）',
        'preview.selectionCopy': '复制描述', 'preview.selectionReselect': '重新选择', 'preview.regionDefault': '区域',
        'preview.chip.bigger': '更醒目', 'preview.chip.biggerText': '把这里改得更醒目、更有主次',
        'preview.chip.color': '改配色', 'preview.chip.colorText': '调整这里的配色，让它更协调、更有质感',
        'preview.chip.copy': '改文案', 'preview.chip.copyText': '把这里的文字改得更清晰、更贴合题材',
        'preview.chip.size': '放大', 'preview.chip.sizeText': '把这里放大一些，注意不要和其他元素重叠',
        'preview.chip.simplify': '简化', 'preview.chip.simplifyText': '简化这里，去掉不必要的视觉噪音',
        'preview.chip.what': '这是什么', 'preview.chip.whatText': '解释这里是什么、目前有什么问题，并给出改进建议',
        'preview.sent': '已发送给 AI，正在修改…', 'preview.sentQueued': '已加入队列：AI 完成当前任务后会处理这条修改',
        'preview.draftDone': '已放入输入框，可继续编辑后发送', 'preview.draftCopied': '已复制到剪贴板，请粘贴到输入框', 'preview.copyDone': '已复制修改描述',
        'preview.quickRunning': 'AI 正在改代码并运行验收…', 'preview.quickRunningDesc': '生成精确修改 → 应用 → 构建/数据/仿真/浏览器/视觉/审计；失败会自动回滚',
        'preview.quickFail': 'AI 直接修改未成功', 'preview.quickNeedSpec': '这条修改涉及关卡数值/规则参数（规格字段），建议用「发送给 AI 修改」走 game_spec update。',
        'preview.quickUseAgent': '改用「发送给 AI 修改」', 'preview.quickRolledBack': '源码已回滚并恢复原验收状态', 'preview.quickRolledBackFail': '回滚/恢复现场未完全成功，请查看工程状态',
        'preview.selectionSaveFail': '选区保存失败，请重试', 'preview.shellNotReady': '预览还没就绪，稍等一秒再试',
        'preview.sendNoAgentTitle': '当前会话没有运行中的 Agent', 'preview.sendNoAgentFallback': '已改为放入输入框，发送即可让 AI 处理',
        'preview.noFiles': '没有可改的源码', 'preview.overwriteAsk': '正在重试…',
        'guide.focusPh': '可选：聚焦方向，例如「关卡节奏」「美术观感」「新手引导」', 'guide.analyze': '重新分析',
        'guide.analyzing': '评审中…', 'guide.autoReview': '自动评审', 'guide.autoReviewHint': '每次构建/验收/直接修改完成后自动重新评审',
        'guide.running.title': 'AI 导师团正在评审…', 'guide.running.desc': '5 个角色并行审阅（关卡 / 系统 / 玩家 / 美术 / QA），再由制作人综合取舍；约 20–60 秒。',
        'guide.running.again': '正在重新评审，下方为上一次结果…',
        'guide.empty.title': '还没有评审结果', 'guide.empty.desc': '点「重新分析」让 5 位 AI 角色从关卡、系统、玩家、美术、QA 视角审阅当前游戏，并给出 3–5 个可执行的下一步方案。',
        'guide.empty.cta': '开始分析', 'guide.error': '评审失败', 'guide.savedAt': '评审于', 'guide.trigger': '触发', 'guide.source': '来源',
        'guide.source.multi': '多智能体 5 角色', 'guide.source.partial': '多智能体（部分角色）', 'guide.source.rolefallback': '角色评审 + 规则方案', 'guide.source.heuristic': '规则引擎（AI 不可用）',
        'guide.trigger.manual': '手动分析', 'guide.trigger.first': '首次打开工程', 'guide.trigger.changed': '工程更新', 'guide.trigger.autoBuild': '验收/构建更新', 'guide.trigger.autoSource': '源码变更', 'guide.trigger.tool': '工具完成', 'guide.trigger.quick': 'AI 直接修改完成', 'guide.trigger.video': '录完演示视频',
        'guide.strengths': '做得好的地方', 'guide.problems': '值得优先解决的问题', 'guide.options': '下一步方案', 'guide.optionsDesc': '选一个直接让 AI 执行，或放入输入框自己调整；每个方案都带依据、步骤与验收要求。',
        'guide.roleOpinions': '5 位角色意见', 'guide.disagreements': '角色分歧与取舍', 'guide.nextQuestion': '需要你拍板', 'guide.llmOff': 'AI 暂不可用，当前为规则引擎方案（仍依据真实验收数据排序）。',
        'guide.apply': '采用并执行', 'guide.applying': '发送中…', 'guide.applied': '已发送给 AI，正在执行', 'guide.appliedQueued': '已发送（排队中，AI 完成当前任务后执行）',
        'guide.draft': '放入输入框', 'guide.copyPlan': '复制方案', 'guide.sendFail': '发送失败', 'guide.copiedPlan': '方案已复制', 'guide.draftDone': '方案已放入输入框',
        'guide.effort': '工作量', 'guide.impact': '影响', 'guide.risk': '风险', 'guide.files': '可能涉及', 'guide.why': '为什么现在做', 'guide.evidence': '依据', 'guide.plan': '执行步骤',
        'guide.effort.S': '小', 'guide.effort.M': '中', 'guide.effort.L': '大', 'guide.impact.high': '影响大', 'guide.impact.medium': '影响中', 'guide.impact.low': '影响小',
        'guide.sev.high': '高', 'guide.sev.medium': '中', 'guide.sev.low': '低', 'guide.recommended': '首选', 'guide.details': '展开依据与步骤', 'guide.hideDetails': '收起依据与步骤',
        'guide.next': '下一步建议', 'guide.history': '历史评审', 'guide.justUpdated': '已更新', 'guide.rolesOk': '{n}/5 角色完成', 'guide.reviewCount': '已评审 {n} 次',
        'guide.footer': '评审由真实验收数据 + 截图驱动；方案可一键交给对话里的 AI 执行，完成后会自动重新评审。',
        'guide.noAgentTitle': '当前会话没有运行中的 Agent', 'guide.noAgentFallback': '已改为放入输入框，直接发送即可让 AI 执行该方案',
        'guide.promptCopied': '已复制',
      },
      en: {
        'tab.preview': 'Game Preview', 'tab.guide': 'AI Director',
        'guide.previewDesc': 'Live preview of your game; select a region and ask AI to modify it.',
        'guide.guideDesc': 'Multi-agent review of next steps with executable options, one click to hand to AI.',
        'header.btn': 'Studio', 'header.title': 'Open Xiaobao Game Studio (live preview + AI director)',
        'header.autoOpened': 'Game Studio opened',
        'common.refresh': 'Refresh', 'common.cancel': 'Cancel', 'common.copy': 'Copy', 'common.copied': 'Copied', 'common.retry': 'Retry',
        'common.close': 'Close', 'common.loading': 'Loading…', 'common.details': 'Details', 'common.hide': 'Collapse',
        'common.recommended': 'Recommended', 'common.optional': 'optional', 'common.working': 'Working…',
        'preview.select': 'Select', 'preview.select.on': 'Exit select', 'preview.auto': 'Auto demo', 'preview.auto.on': 'Stop demo',
        'preview.rebuild': 'Build & check', 'preview.rebuildLong': 'Rebuild & check',
        'preview.record': 'Record', 'preview.video': 'Video', 'preview.aiGuide': 'AI Director',
        'preview.reload': 'Reload preview', 'preview.device.auto': 'Fit', 'preview.device.landscape': 'Landscape 16:9', 'preview.device.portrait': 'Portrait 9:16',
        'preview.hint': 'Click to select a button/element, or drag to select a region (Esc to exit)',
        'preview.hintHover': 'Click to select {name}; drag to select any region',
        'preview.live': 'Live', 'preview.stale': 'Source changed; preview shows the last build', 'preview.staleBtn': 'Rebuild & check',
        'preview.notBuilt.title': 'No preview build yet', 'preview.notBuilt.desc': 'This Cocos project has no web build yet. Run game_build, or use the button below.',
        'preview.notBuilt.btn': 'Rebuild & check',
        'preview.noProject.title': 'No game project in this workspace', 'preview.noProject.desc': 'Ask AI to create a game from one sentence, and live preview + director will appear here.',
        'preview.noProject.cta': 'Create a game', 'preview.noProject.draft': 'Use Xiaobao Game Engine to build a game: ',
        'preview.workspace': 'Workspace', 'preview.emptyGame': 'Game is starting…', 'preview.gameError': 'Preview failed to load',
        'preview.retry': 'Retry', 'preview.reloadDone': 'Preview reloaded', 'preview.reloadAuto': 'Update detected; reloaded automatically',
        'preview.status.auto': 'Auto demo', 'preview.status.playing': 'Playing', 'preview.status.won': 'Won', 'preview.status.lost': 'Lost', 'preview.status.idle': 'Idle',
        'preview.building': 'Building & checking (browser + audit; ~1 min for Cocos)…', 'preview.buildDone': 'Build & check passed', 'preview.buildFail': 'Build & check failed',
        'preview.recording': 'Recording demo video ({s}s)…', 'preview.recordingDesc': 'Capturing real gameplay; converting to MP4 / GIF / storyboard',
        'preview.recordDone': 'Demo video is ready', 'preview.recordFail': 'Video recording failed', 'preview.recordMenu': 'Record demo video', 'preview.recordReviewOpt': 'Also run AI video review',
        'preview.video.title': 'Demo video', 'preview.video.none': 'No demo video yet', 'preview.video.noneDesc': 'Click Record to capture real gameplay (8s, bot auto demo). Great for sharing and AI review.',
        'preview.video.recordNow': 'Record 8s demo', 'preview.video.aiReview': 'AI review', 'preview.video.reviewing': 'AI is reviewing…',
        'preview.video.openMp4': 'Open MP4', 'preview.video.openGif': 'Open GIF', 'preview.video.storyboard': 'Storyboard', 'preview.video.reviewTitle': 'AI review',
        'preview.video.noReview': 'No review yet', 'preview.video.issues': 'Issues', 'preview.video.suggestions': 'Suggestions', 'preview.video.strengths': 'Strengths',
        'preview.video.verdict.keep': 'Keep', 'preview.video.verdict.polish': 'Polish', 'preview.video.verdict.rework': 'Rework',
        'preview.video.reviewSource.heuristic': 'Rule engine (AI unavailable)',
        'preview.newReview': 'Director updated suggestions', 'preview.viewGuide': 'View options',
        'preview.quickResult': 'AI edited and passed checks', 'preview.quickFiles': 'Files changed', 'preview.quickCheck': 'Checks',
        'preview.selectionTitle': 'Modify selection', 'preview.selectionRegion': 'Region', 'preview.selectionHit': 'Hit', 'preview.selectionScene': 'Scene',
        'preview.selectionInstr': 'What should change? e.g. make this button stand out; enlarge the title; warmer palette…',
        'preview.selectionSend': 'Send to AI', 'preview.selectionSendHint': 'Send to the agent with screenshot and context',
        'preview.selectionDraft': 'Put in composer', 'preview.selectionQuick': 'AI quick edit', 'preview.selectionQuickHint': 'Model patches code and runs checks (~1 min; auto rollback on failure)',
        'preview.selectionCopy': 'Copy description', 'preview.selectionReselect': 'Reselect', 'preview.regionDefault': 'Region',
        'preview.chip.bigger': 'Stand out', 'preview.chip.biggerText': 'Make this stand out more with clearer hierarchy',
        'preview.chip.color': 'Recolor', 'preview.chip.colorText': 'Adjust colors here to be more harmonious and polished',
        'preview.chip.copy': 'Copy text', 'preview.chip.copyText': 'Rewrite the text here to be clearer and fit the theme',
        'preview.chip.size': 'Enlarge', 'preview.chip.sizeText': 'Make this larger without overlapping other elements',
        'preview.chip.simplify': 'Simplify', 'preview.chip.simplifyText': 'Simplify this area and remove visual noise',
        'preview.chip.what': 'What is this', 'preview.chip.whatText': 'Explain what this area is, what problems it has, and suggest improvements',
        'preview.sent': 'Sent to AI; editing…', 'preview.sentQueued': 'Queued: AI will handle this right after its current task',
        'preview.draftDone': 'Added to composer; edit and send', 'preview.draftCopied': 'Copied; paste into composer', 'preview.copyDone': 'Description copied',
        'preview.quickRunning': 'AI is editing and running checks…', 'preview.quickRunningDesc': 'Generate exact edits → apply → build/data/sim/browser/visual/audit; auto rollback on failure',
        'preview.quickFail': 'AI quick edit failed', 'preview.quickNeedSpec': 'This touches spec-driven level/rule values; use “Send to AI” so it goes through game_spec update.',
        'preview.quickUseAgent': 'Use “Send to AI”', 'preview.quickRolledBack': 'Source rolled back and previous checks restored', 'preview.quickRolledBackFail': 'Rollback/restore was incomplete; inspect project state',
        'preview.selectionSaveFail': 'Failed to save selection', 'preview.shellNotReady': 'Preview not ready yet; try again in a second',
        'preview.sendNoAgentTitle': 'No live agent in this session', 'preview.sendNoAgentFallback': 'Moved to composer; send it to let AI handle it',
        'preview.noFiles': 'No editable source files', 'preview.overwriteAsk': 'Retrying…',
        'guide.focusPh': 'Optional focus, e.g. “level pacing”, “art polish”, “onboarding”', 'guide.analyze': 'Re-analyze',
        'guide.analyzing': 'Analyzing…', 'guide.autoReview': 'Auto review', 'guide.autoReviewHint': 'Re-run review after each build/check/quick edit',
        'guide.running.title': 'AI director panel is reviewing…', 'guide.running.desc': '5 roles in parallel (levels / systems / player / art / QA), then a producer synthesizes options; ~20–60s.',
        'guide.running.again': 'Re-analyzing; showing the previous result below…',
        'guide.empty.title': 'No review yet', 'guide.empty.desc': 'Click Re-analyze to have 5 AI roles review the game from level, system, player, art and QA angles and propose 3–5 executable next steps.',
        'guide.empty.cta': 'Start analysis', 'guide.error': 'Review failed', 'guide.savedAt': 'Reviewed', 'guide.trigger': 'Trigger', 'guide.source': 'Source',
        'guide.source.multi': 'Multi-agent (5 roles)', 'guide.source.partial': 'Multi-agent (partial)', 'guide.source.rolefallback': 'Roles + rule-based options', 'guide.source.heuristic': 'Rule engine (AI unavailable)',
        'guide.trigger.manual': 'Manual', 'guide.trigger.first': 'First open', 'guide.trigger.changed': 'Project updated', 'guide.trigger.autoBuild': 'Check/build updated', 'guide.trigger.autoSource': 'Source changed', 'guide.trigger.tool': 'Tool finished', 'guide.trigger.quick': 'AI quick edit finished', 'guide.trigger.video': 'Video recorded',
        'guide.strengths': 'What works', 'guide.problems': 'Worth fixing first', 'guide.options': 'Next-step options', 'guide.optionsDesc': 'Pick one to hand to AI, or put it in the composer to adjust. Each option carries evidence, steps and acceptance criteria.',
        'guide.roleOpinions': 'Role opinions', 'guide.disagreements': 'Disagreements & trade-offs', 'guide.nextQuestion': 'Decision needed', 'guide.llmOff': 'AI unavailable; showing rule-engine options grounded in real check data.',
        'guide.apply': 'Apply & run', 'guide.applying': 'Sending…', 'guide.applied': 'Sent to AI; running', 'guide.appliedQueued': 'Sent (queued; runs after current task)',
        'guide.draft': 'Put in composer', 'guide.copyPlan': 'Copy plan', 'guide.sendFail': 'Send failed', 'guide.copiedPlan': 'Plan copied', 'guide.draftDone': 'Plan added to composer',
        'guide.effort': 'Effort', 'guide.impact': 'Impact', 'guide.risk': 'Risk', 'guide.files': 'Likely files', 'guide.why': 'Why now', 'guide.evidence': 'Evidence', 'guide.plan': 'Steps',
        'guide.effort.S': 'S', 'guide.effort.M': 'M', 'guide.effort.L': 'L', 'guide.impact.high': 'High', 'guide.impact.medium': 'Medium', 'guide.impact.low': 'Low',
        'guide.sev.high': 'High', 'guide.sev.medium': 'Medium', 'guide.sev.low': 'Low', 'guide.recommended': 'Top pick', 'guide.details': 'Show evidence & steps', 'guide.hideDetails': 'Hide evidence & steps',
        'guide.next': 'Next step', 'guide.history': 'History', 'guide.justUpdated': 'Updated', 'guide.rolesOk': '{n}/5 roles done', 'guide.reviewCount': '{n} reviews',
        'guide.footer': 'Grounded in real check data + screenshots; hand an option to the agent and the director re-reviews automatically after it finishes.',
        'guide.noAgentTitle': 'No live agent in this session', 'guide.noAgentFallback': 'Moved to composer; send it to run the option',
        'guide.promptCopied': 'Copied',
      },
    };
    function tx(t, key, vars) {
      let s = '';
      try { if (t) { const v = t(key); if (v && v !== key) s = v; } } catch (e) { /* ignore */ }
      if (!s) s = DICT.zh[key] || key;
      if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
      return s;
    }

    /* ============================== 图标 ============================== */
    const ICON_PATHS = {
      gamepad: ['M6 11h4', 'M8 9v4', 'M15 12h.01', 'M18 10h.01', 'M17.32 5H6.68a4 4 0 0 0-3.96 3.44c-.08.66-.32 1.84-.56 3.1C1.8 13.9 3 15 4.5 15c.9 0 1.6-.4 2.1-1.1L8 12h8l1.4 1.9c.5.7 1.2 1.1 2.1 1.1 1.5 0 2.7-1.1 2.34-3.46-.24-1.26-.48-2.44-.56-3.1A4 4 0 0 0 17.32 5Z'],
      sparkles: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z', 'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z'],
      select: ['M4 4l7 16 2.2-6.8L20 11 4 4Z', 'M13.5 13.5L20 20'],
      play: ['M7 4.5v15l12-7.5-12-7.5Z'],
      stop: ['M6 6h12v12H6z'],
      refresh: ['M20 11a8 8 0 0 0-14.9-3', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.9 3', 'M20 20v-4h-4'],
      hammer: ['M14.5 5.5l4 4', 'M3 21l7.5-7.5', 'M12.5 3.5l8 8-3 3-8-8 3-3Z'],
      video: ['M4 6h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z', 'M17 10l5-3v10l-5-3'],
      x: ['M6 6l12 12', 'M18 6L6 18'],
      copy: ['M9 9h10v10H9z', 'M5 15V5h10'],
      send: ['M21 3L10 14', 'M21 3l-7 18-4-7-7-4 18-7Z'],
      wand: ['M15 4V2', 'M15 10V8', 'M11 6H9', 'M21 6h-2', 'M18.5 3.5l-1 1', 'M18.5 8.5l-1-1', 'M11.5 3.5l1 1', 'M3 21L14 10l-2-2L3 21Z'],
      check: ['M4 12.5l5 5L20 6.5'],
      alert: ['M12 3L2 21h20L12 3Z', 'M12 10v4', 'M12 17.5h.01'],
      star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z'],
      loader: ['M12 3a9 9 0 1 0 9 9'],
      external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 13v6H5V6h6'],
      chevronDown: ['M6 9l6 6 6-6'],
      arrowRight: ['M4 12h16', 'M14 6l6 6-6 6'],
      info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 11v6', 'M12 7.5h.01'],
      clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 7v5l3 2'],
      users: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.2a3.5 3.5 0 0 1 0 6.6', 'M18 14.3a6.5 6.5 0 0 1 3.5 5.7'],
      film: ['M3 4h18v16H3z', 'M7 4v16', 'M17 4v16', 'M3 9h4', 'M3 15h4', 'M17 9h4', 'M17 15h4'],
      wandSpark: ['M4 20L15 9', 'M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z', 'M19 12l.7 1.3L21 14l-1.3.7L19 16l-.7-1.3L17 14l1.3-.7L19 12Z'],
      image: ['M3 5h18v14H3z', 'M3 16l5-5 4 4 3-3 6 6', 'M8.5 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z'],
      more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
    };
    function Icon({ name, size = 14, spin, style }) {
      const p = ICON_PATHS[name] || ICON_PATHS.info;
      const cls = 'xb-icon' + (spin ? ' xb-spin' : '');
      return h('svg', { className: cls, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style }, p.map((d, i) => h('path', { key: i, d })));
    }

    /* ============================== 样式 ============================== */
    const CSS = `
.xb-root{height:100%;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,#15161c);color:var(--dsw-alias-label-primary,#e9ebf2);font:13px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;position:relative;overflow:hidden;-webkit-font-smoothing:antialiased}
.xb-root *{box-sizing:border-box}
.xb-root button,.xb-root select,.xb-root textarea,.xb-root input{font-family:inherit}
.xb-spin{animation:xbSpin 1s linear infinite}
@keyframes xbSpin{to{transform:rotate(360deg)}}
@keyframes xbFade{from{opacity:0}to{opacity:1}}
@keyframes xbUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes xbPulse{0%,100%{opacity:.35}50%{opacity:.9}}
@keyframes xbShimmer{0%{background-position:-360px 0}100%{background-position:360px 0}}
.xb-head{flex:none;padding:10px 12px 8px;display:flex;flex-direction:column;gap:7px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.08));background:var(--dsw-alias-bg-base,#15161c)}
.xb-row{display:flex;align-items:center;gap:6px;min-width:0}
.xb-row.wrap{flex-wrap:wrap}
.xb-grow{flex:1;min-width:0}
.xb-select{appearance:none;-webkit-appearance:none;background-color:var(--dsw-alias-bg-layer-1,#1d1f27);color:inherit;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.1));border-radius:8px;padding:5px 24px 5px 9px;font-size:12.5px;font-weight:650;max-width:100%;cursor:pointer;text-overflow:ellipsis;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%23949db3' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;height:29px;outline:none}
.xb-select:hover{background-color:var(--dsw-alias-bg-layer-2,#242731)}
.xb-select:focus{border-color:#7b61ff}
.xb-project{display:flex;align-items:center;gap:6px;min-width:0;flex:1}
.xb-project .xb-select{flex:0 1 auto;min-width:96px;max-width:230px}
.xb-tag{display:inline-flex;align-items:center;height:19px;padding:0 6px;border-radius:5px;font-size:10.5px;font-weight:700;letter-spacing:.02em;white-space:nowrap;flex:none}
.xb-tag.violet{background:color-mix(in srgb,#7b61ff 18%,transparent);color:#b9adff}
.xb-tag.blue{background:color-mix(in srgb,#3b82f6 18%,transparent);color:#9cc4ff}
.xb-tag.amber{background:color-mix(in srgb,#f59e0b 16%,transparent);color:#ffc86b}
.xb-tag.green{background:color-mix(in srgb,#22c55e 16%,transparent);color:#7fe0a3}
.xb-tag.red{background:color-mix(in srgb,#ef4444 16%,transparent);color:#ff9b9b}
.xb-tag.gray{background:var(--dsw-alias-bg-layer-2,#262933);color:var(--dsw-alias-label-secondary,#9aa3b5)}
.xb-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--dsw-alias-label-secondary,#8b94a7)}
.xb-dot.live{background:#34d399;box-shadow:0 0 0 3px rgba(52,211,153,.16)}
.xb-dot.busy{background:#7b61ff;animation:xbPulse 1.2s ease infinite}
.xb-dot.warn{background:#f59e0b}
.xb-dot.err{background:#ef4444}
.xb-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:29px;padding:0 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.1));background:var(--dsw-alias-bg-layer-1,#1d1f27);color:inherit;font-size:12px;font-weight:650;cursor:pointer;white-space:nowrap;transition:background .12s,border-color .12s,transform .06s,filter .12s;user-select:none;line-height:1}
.xb-btn:hover{background:var(--dsw-alias-bg-layer-2,#262933);border-color:var(--dsw-alias-border-l2,rgba(255,255,255,.18))}
.xb-btn:active{transform:scale(.97)}
.xb-btn[disabled],.xb-btn.disabled{opacity:.48;cursor:default;pointer-events:none}
.xb-btn.primary{background:linear-gradient(135deg,#5b6cff,#4a67ff);border-color:transparent;color:#fff;box-shadow:0 2px 10px rgba(74,103,255,.28)}
.xb-btn.primary:hover{filter:brightness(1.08)}
.xb-btn.violet{background:linear-gradient(135deg,#7b61ff,#4f8dff);border-color:transparent;color:#fff;box-shadow:0 2px 10px rgba(90,104,255,.22)}
.xb-btn.violet:hover{filter:brightness(1.08)}
.xb-btn.ghost{background:transparent;border-color:transparent;color:var(--dsw-alias-label-secondary,#aab2c2)}
.xb-btn.ghost:hover{background:var(--dsw-alias-bg-layer-2,#262933);color:inherit}
.xb-btn.active{border-color:#7b61ff;color:#c2b8ff;background:color-mix(in srgb,#7b61ff 15%,transparent)}
.xb-btn.active:hover{background:color-mix(in srgb,#7b61ff 22%,transparent)}
.xb-btn.sm{height:25px;padding:0 7px;font-size:11.5px;border-radius:6px;gap:4px}
.xb-btn.xs{height:22px;padding:0 6px;font-size:11px;border-radius:6px;gap:3px}
.xb-icon{flex:none;display:block}
.xb-iconbtn{width:29px;padding:0}
.xb-hint{font-size:11.5px;color:var(--dsw-alias-label-secondary,#9aa3b5);line-height:1.45}
.xb-banner{flex:none;display:flex;align-items:center;gap:7px;padding:6px 12px;font-size:11.5px;font-weight:600;border-bottom:1px solid transparent}
.xb-banner.warn{background:color-mix(in srgb,#f59e0b 12%,transparent);color:#ffcc80;border-bottom-color:color-mix(in srgb,#f59e0b 25%,transparent)}
.xb-banner.good{background:color-mix(in srgb,#22c55e 11%,transparent);color:#8ee7ad;border-bottom-color:color-mix(in srgb,#22c55e 22%,transparent)}
.xb-banner.violet{background:color-mix(in srgb,#7b61ff 12%,transparent);color:#c7bdff;border-bottom-color:color-mix(in srgb,#7b61ff 22%,transparent)}
.xb-banner.err{background:color-mix(in srgb,#ef4444 12%,transparent);color:#ffb0b0;border-bottom-color:color-mix(in srgb,#ef4444 22%,transparent)}
.xb-banner .xb-btn{margin-left:auto}

/* ---------- 预览 ---------- */
.xb-stage-wrap{flex:1;min-height:0;position:relative;display:flex;flex-direction:column;background:#080a10;overflow:hidden}
.xb-stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(120% 90% at 50% 0%,#141b2c 0%,#0a0c13 66%);padding:10px}
.xb-frame{position:relative;border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,.11);box-shadow:0 16px 46px rgba(0,0,0,.55),0 0 0 1px rgba(0,0,0,.5);background:#0b0d12;flex:none}
.xb-frame iframe{display:block;width:100%;height:100%;border:0;background:#0b0d12}
.xb-overlay{position:absolute;inset:0;z-index:3;pointer-events:none}
.xb-overlay.selecting{pointer-events:auto;cursor:crosshair;background:rgba(8,10,18,.03)}
.xb-hover{position:absolute;border:1.5px solid #8b76ff;background:color-mix(in srgb,#7b61ff 16%,transparent);border-radius:6px;pointer-events:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.28),0 0 0 1px rgba(0,0,0,.35);transition:left .06s linear,top .06s linear,width .06s linear,height .06s linear}
.xb-hover-tag{position:absolute;z-index:5;background:#231f4d;color:#e2dcff;border:1px solid #7b61ff;border-radius:5px;padding:1px 6px;font-size:10.5px;font-weight:700;white-space:nowrap;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.4);max-width:260px;overflow:hidden;text-overflow:ellipsis}
.xb-drag{position:absolute;border:1.6px dashed #b3a4ff;background:color-mix(in srgb,#7b61ff 20%,transparent);border-radius:4px;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
.xb-drag-size{position:absolute;right:4px;bottom:4px;background:rgba(10,10,20,.86);color:#d7d0ff;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:700;font-variant-numeric:tabular-nums}
.xb-stage-veil{position:absolute;inset:0;z-index:8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;background:rgba(7,9,15,.84);backdrop-filter:blur(7px);color:#dbe1ee;text-align:center;padding:22px;animation:xbFade .18s ease}
.xb-stage-veil .t{font-size:13.5px;font-weight:700;color:#f0f2f8}
.xb-stage-veil .d{font-size:11.5px;color:#98a2b8;max-width:320px;line-height:1.55}
.xb-spinner{width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,.14);border-top-color:#8b76ff;animation:xbSpin .8s linear infinite;flex:none}
.xb-spinner.sm{width:13px;height:13px;border-width:1.6px}
.xb-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;padding:26px 22px;color:var(--dsw-alias-label-secondary,#9aa3b5);background:radial-gradient(100% 80% at 50% 0%,rgba(123,97,255,.09),transparent 70%)}
.xb-empty .ico{width:44px;height:44px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,#7b61ff 14%,transparent);color:#b9adff;margin-bottom:2px}
.xb-empty .t{font-size:14px;font-weight:700;color:var(--dsw-alias-label-primary,#e9ebf2)}
.xb-empty .d{font-size:12px;max-width:340px;line-height:1.6}
.xb-empty code{font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--dsw-alias-bg-layer-2,#252832);padding:1px 5px;border-radius:4px;color:inherit}
.xb-statusbar{flex:none;display:flex;align-items:center;gap:8px;height:30px;padding:0 12px;border-top:1px solid rgba(255,255,255,.07);background:#0b0d14;color:#9aa4ba;font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden}
.xb-statusbar .sb-scene{color:#e3e8f4;font-weight:650;overflow:hidden;text-overflow:ellipsis}
.xb-statusbar .sb-right{margin-left:auto;display:flex;align-items:center;gap:8px;flex:none}
.xb-statusbar .sb-flag{display:inline-flex;align-items:center;gap:4px;color:#b8c2d8}
.xb-statusbar .sb-flag.auto{color:#b9adff}
.xb-modal{position:absolute;inset:0;z-index:30;background:rgba(4,6,12,.62);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:12px;animation:xbFade .16s ease}
.xb-card{background:var(--dsw-alias-bg-overlay,#1f222b);color:var(--dsw-alias-label-primary,#e9ebf2);border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));border-radius:14px;box-shadow:0 26px 74px rgba(0,0,0,.6);width:100%;max-width:500px;max-height:100%;display:flex;flex-direction:column;overflow:hidden;animation:xbUp .18s ease}
.xb-card.wide{max-width:620px}
.xb-card-head{flex:none;display:flex;align-items:center;gap:8px;padding:11px 14px 9px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.09))}
.xb-card-head .ttl{font-size:13.5px;font-weight:750;display:flex;align-items:center;gap:6px}
.xb-card-head .x{margin-left:auto}
.xb-card-body{padding:12px 14px;overflow-y:auto;min-height:0;display:flex;flex-direction:column;gap:10px}
.xb-card-foot{flex:none;display:flex;align-items:center;gap:7px;padding:10px 14px 12px;border-top:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.09));flex-wrap:wrap}
.xb-card-foot .spacer{flex:1}
.xb-sel-preview{display:flex;gap:10px;align-items:flex-start}
.xb-sel-thumb{width:168px;flex:none;border-radius:9px;overflow:hidden;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));background:#0a0c12;box-shadow:0 6px 18px rgba(0,0,0,.35)}
.xb-sel-thumb img{display:block;width:100%;max-height:120px;object-fit:contain;background:#0a0c12}
.xb-sel-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.xb-kv{display:flex;gap:6px;font-size:11.5px;line-height:1.45;align-items:baseline}
.xb-kv .k{flex:none;color:var(--dsw-alias-label-secondary,#9aa3b5);min-width:34px}
.xb-kv .v{min-width:0;word-break:break-word;font-weight:600}
.xb-kv .v.mono{font:11px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500;color:var(--dsw-alias-label-secondary,#9aa3b5);word-break:break-all}
.xb-instr{width:100%;min-height:74px;resize:vertical;background:var(--dsw-alias-bg-base,#15161c);color:inherit;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));border-radius:9px;padding:8px 10px;font-size:12.5px;line-height:1.55;outline:none}
.xb-instr:focus{border-color:#7b61ff;box-shadow:0 0 0 3px color-mix(in srgb,#7b61ff 18%,transparent)}
.xb-chips{display:flex;flex-wrap:wrap;gap:5px}
.xb-chip{display:inline-flex;align-items:center;height:23px;padding:0 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-1,#1d1f27);color:var(--dsw-alias-label-secondary,#aab2c2);font-size:11px;font-weight:650;cursor:pointer;transition:all .12s}
.xb-chip:hover{border-color:#7b61ff;color:#c9c0ff;background:color-mix(in srgb,#7b61ff 12%,transparent)}
.xb-note{font-size:11.5px;line-height:1.5;border-radius:8px;padding:7px 9px;display:flex;gap:6px;align-items:flex-start}
.xb-note.info{background:color-mix(in srgb,#7b61ff 10%,transparent);color:#c5bcff}
.xb-note.warn{background:color-mix(in srgb,#f59e0b 11%,transparent);color:#ffd08a}
.xb-note.err{background:color-mix(in srgb,#ef4444 11%,transparent);color:#ffb3b3}
.xb-note.ok{background:color-mix(in srgb,#22c55e 11%,transparent);color:#93e7b1}
.xb-note .xb-icon{margin-top:2px}
.xb-progress{height:3px;border-radius:99px;background:var(--dsw-alias-bg-layer-2,#262933);overflow:hidden;flex:none}
.xb-progress>i{display:block;height:100%;width:36%;border-radius:99px;background:linear-gradient(90deg,#7b61ff,#4f8dff);animation:xbIndet 1.3s ease-in-out infinite}
@keyframes xbIndet{0%{transform:translateX(-110%)}100%{transform:translateX(320%)}}
.xb-toast{position:absolute;left:50%;bottom:42px;transform:translateX(-50%);z-index:40;background:#20232e;color:#f2f4fa;border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:7px 12px;font-size:12px;font-weight:600;box-shadow:0 14px 38px rgba(0,0,0,.5);display:flex;align-items:center;gap:6px;max-width:86%;animation:xbUp .18s ease;pointer-events:none}
.xb-toast.ok{border-color:color-mix(in srgb,#22c55e 50%,transparent)}
.xb-toast.err{border-color:color-mix(in srgb,#ef4444 55%,transparent)}
.xb-toast .xb-icon{color:#9be7b6}
.xb-toast.err .xb-icon{color:#ff9c9c}
.xb-toast.violet .xb-icon{color:#c2b8ff}
.xb-pop{position:absolute;z-index:35;background:var(--dsw-alias-bg-overlay,#1f222b);color:var(--dsw-alias-label-primary,#e9ebf2);border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));border-radius:11px;box-shadow:0 18px 50px rgba(0,0,0,.55);padding:8px;min-width:190px;animation:xbUp .14s ease}
.xb-pop .pop-row{display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border-radius:7px;border:0;background:transparent;color:inherit;font-size:12px;font-weight:600;cursor:pointer;text-align:left}
.xb-pop .pop-row:hover{background:var(--dsw-alias-bg-layer-2,#282b36)}
.xb-pop .pop-title{font-size:10.5px;font-weight:750;color:var(--dsw-alias-label-secondary,#9aa3b5);padding:2px 8px 4px;letter-spacing:.04em;text-transform:uppercase}
.xb-pop .pop-sep{height:1px;background:var(--dsw-alias-border-l1,rgba(255,255,255,.09));margin:5px 4px}
.xb-pop label.ck{display:flex;align-items:center;gap:6px;padding:5px 8px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#aab2c2);cursor:pointer}
.xb-pop select{width:100%;height:27px;background:var(--dsw-alias-bg-base,#15161c);color:inherit;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.12));border-radius:7px;padding:0 6px;font-size:11.5px}
.xb-video{width:100%;border-radius:10px;overflow:hidden;background:#000;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));display:block;max-height:300px}
.xb-video-links{display:flex;flex-wrap:wrap;gap:6px}
.xb-video-links a{display:inline-flex;align-items:center;gap:4px;height:25px;padding:0 8px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.12));background:var(--dsw-alias-bg-layer-1,#1d1f27);color:inherit;text-decoration:none;font-size:11.5px;font-weight:650}
.xb-video-links a:hover{border-color:color-mix(in srgb,#7b61ff 55%,transparent);color:#c9c0ff}
.xb-review-box{border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.1));border-radius:10px;padding:9px 10px;background:var(--dsw-alias-bg-base,#15161c);display:flex;flex-direction:column;gap:6px}
.xb-review-box .rb-head{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700}
.xb-score{display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:24px;padding:0 6px;border-radius:7px;font-size:12.5px;font-weight:800;font-variant-numeric:tabular-nums;background:linear-gradient(135deg,#7b61ff,#4f8dff);color:#fff}
.xb-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px}
.xb-list li{font-size:11.8px;line-height:1.5;display:flex;gap:6px;align-items:flex-start}
.xb-list li .b{flex:none;margin-top:4px;width:5px;height:5px;border-radius:50%;background:#7b61ff}
.xb-list li .b.green{background:#22c55e}
.xb-list li .b.amber{background:#f59e0b}
.xb-list li .b.red{background:#ef4444}
.xb-list li .ev{color:var(--dsw-alias-label-secondary,#9aa3b5);font-size:11px}
.xb-role-chips{display:flex;flex-wrap:wrap;gap:5px}
.xb-role-chip{display:inline-flex;align-items:center;gap:4px;height:23px;padding:0 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#272a34);font-size:10.8px;font-weight:650;color:var(--dsw-alias-label-secondary,#b3bbcb)}
.xb-role-chip .rd{width:5px;height:5px;border-radius:50%;background:#34d399}
.xb-role-chip.fail .rd{background:#f59e0b}
.xb-role-chip.idle .rd{background:#7b61ff;animation:xbPulse 1.1s ease infinite}
.xb-skel{height:11px;border-radius:6px;background:linear-gradient(90deg,var(--dsw-alias-bg-layer-1,#1d1f27) 0%,var(--dsw-alias-bg-layer-2,#2a2d38) 50%,var(--dsw-alias-bg-layer-1,#1d1f27) 100%);background-size:720px 100%;animation:xbShimmer 1.6s linear infinite}
.xb-skel.w40{width:40%}.xb-skel.w60{width:60%}.xb-skel.w80{width:80%}.xb-skel.h16{height:16px}.xb-skel.h28{height:30px;border-radius:9px}

/* ---------- 引导 ---------- */
.xb-guide-body{flex:1;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
.xb-guide-body::-webkit-scrollbar,.xb-card-body::-webkit-scrollbar{width:8px;height:8px}
.xb-guide-body::-webkit-scrollbar-thumb,.xb-card-body::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2,rgba(255,255,255,.16));border-radius:99px;border:2px solid transparent;background-clip:padding-box}
.xb-guide-body::-webkit-scrollbar-thumb:hover,.xb-card-body::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-label-secondary,#7b8496);background-clip:padding-box;border:2px solid transparent}
.xb-section-title{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-secondary,#8f98ac);display:flex;align-items:center;gap:6px;margin:2px 1px 0}
.xb-section-title .line{flex:1;height:1px;background:var(--dsw-alias-border-l1,rgba(255,255,255,.08))}
.xb-hero{border-radius:13px;padding:12px 13px;background:linear-gradient(155deg,color-mix(in srgb,#7b61ff 16%,var(--dsw-alias-bg-layer-1,#1d1f27)) 0%,var(--dsw-alias-bg-layer-1,#1d1f27) 58%);border:1px solid color-mix(in srgb,#7b61ff 34%,var(--dsw-alias-border-l1,rgba(255,255,255,.1)));display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden}
.xb-hero:after{content:"";position:absolute;right:-40px;top:-50px;width:160px;height:160px;border-radius:50%;background:radial-gradient(circle,rgba(123,97,255,.22),transparent 68%);pointer-events:none}
.xb-hero .eyebrow{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#b9adff}
.xb-hero .hl{font-size:16.5px;font-weight:800;line-height:1.35;letter-spacing:-.01em;color:var(--dsw-alias-label-primary,#f2f4fa);position:relative}
.xb-hero .as{font-size:12.3px;line-height:1.68;color:var(--dsw-alias-label-secondary,#b9c0cf)}
.xb-meta-row{display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:10.8px;color:var(--dsw-alias-label-secondary,#8f98ac)}
.xb-meta-row .sep{opacity:.5}
.xb-opt{border-radius:13px;background:var(--dsw-alias-bg-layer-1,#1d1f27);border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.1));padding:11px 12px;display:flex;flex-direction:column;gap:7px;transition:border-color .15s,box-shadow .15s,transform .15s;animation:xbUp .22s ease both;position:relative}
.xb-opt:hover{border-color:var(--dsw-alias-border-l2,rgba(255,255,255,.2))}
.xb-opt.rec{border-color:color-mix(in srgb,#7b61ff 52%,transparent);background:linear-gradient(180deg,color-mix(in srgb,#7b61ff 10%,var(--dsw-alias-bg-layer-1,#1d1f27)),var(--dsw-alias-bg-layer-1,#1d1f27) 62%);box-shadow:0 8px 26px rgba(80,64,200,.16)}
.xb-opt-top{display:flex;align-items:flex-start;gap:8px}
.xb-rank{flex:none;width:24px;height:24px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;background:var(--dsw-alias-bg-layer-2,#272a34);color:var(--dsw-alias-label-secondary,#b3bbcb);font-variant-numeric:tabular-nums}
.xb-opt.rec .xb-rank{background:linear-gradient(135deg,#7b61ff,#4f8dff);color:#fff;box-shadow:0 3px 10px rgba(100,90,255,.35)}
.xb-opt-title{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.xb-opt-title .t{font-size:13.8px;font-weight:750;line-height:1.38;letter-spacing:-.005em;color:var(--dsw-alias-label-primary,#f0f2f8)}
.xb-opt-title .ol{font-size:11.8px;color:var(--dsw-alias-label-secondary,#b3bbcb);line-height:1.5}
.xb-opt-tags{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.xb-opt-why{font-size:11.8px;line-height:1.6;color:var(--dsw-alias-label-secondary,#c0c6d4)}
.xb-opt-detail{display:flex;flex-direction:column;gap:6px;border-top:1px dashed var(--dsw-alias-border-l1,rgba(255,255,255,.1));padding-top:8px;margin-top:1px}
.xb-opt-detail .dl{font-size:10.5px;font-weight:800;color:var(--dsw-alias-label-secondary,#8f98ac);letter-spacing:.04em;text-transform:uppercase;margin-bottom:2px}
.xb-opt-detail ol{margin:0;padding-left:16px;display:flex;flex-direction:column;gap:3px;font-size:11.8px;line-height:1.55;color:var(--dsw-alias-label-secondary,#c0c6d4)}
.xb-opt-detail .filechips{display:flex;flex-wrap:wrap;gap:4px}
.xb-opt-detail .filechip{font:10.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--dsw-alias-bg-base,#15161c);border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.09));border-radius:5px;padding:1px 5px;color:var(--dsw-alias-label-secondary,#aeb6c6)}
.xb-opt-detail .risk{font-size:11.5px;line-height:1.55;color:#ffcf9a}
.xb-opt-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:1px}
.xb-opt-actions .spacer{flex:1}
.xb-opt-actions .linkbtn{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#9aa3b5);font-size:11px;font-weight:650;cursor:pointer;padding:3px 5px;border-radius:6px}
.xb-opt-actions .linkbtn:hover{color:inherit;background:var(--dsw-alias-bg-layer-2,#282b36)}
.xb-opt.sent{border-color:color-mix(in srgb,#22c55e 45%,transparent)}
.xb-probs{display:flex;flex-direction:column;gap:6px;border-radius:12px;background:var(--dsw-alias-bg-layer-1,#1d1f27);border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.09));padding:10px 11px}
.xb-prob{display:flex;gap:7px;align-items:flex-start;font-size:12px;line-height:1.5}
.xb-prob .dot{flex:none;margin-top:5px;width:6px;height:6px;border-radius:50%;background:#f59e0b}
.xb-prob.high .dot{background:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.14)}
.xb-prob.low .dot{background:#7b8496}
.xb-prob .pt{flex:1;min-width:0;font-weight:600;color:var(--dsw-alias-label-primary,#e6e9f1)}
.xb-prob .pe{display:block;font-weight:450;font-size:11px;color:var(--dsw-alias-label-secondary,#939cb0);margin-top:1px;word-break:break-word}
.xb-disagree{border-radius:11px;border:1px solid color-mix(in srgb,#f59e0b 32%,transparent);background:color-mix(in srgb,#f59e0b 7%,var(--dsw-alias-bg-layer-1,#1d1f27));padding:9px 11px;display:flex;flex-direction:column;gap:5px}
.xb-disagree .dt{font-size:11.5px;font-weight:750;color:#ffd08a}
.xb-disagree .dv{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary,#c0c6d4)}
.xb-disagree .dv b{color:var(--dsw-alias-label-primary,#e6e9f1);font-weight:700}
.xb-roles{border-radius:12px;background:var(--dsw-alias-bg-layer-1,#1d1f27);border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.09));overflow:hidden}
.xb-roles summary{list-style:none;cursor:pointer;padding:9px 11px;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;user-select:none}
.xb-roles summary::-webkit-details-marker{display:none}
.xb-roles summary .caret{transition:transform .15s;color:var(--dsw-alias-label-secondary,#9aa3b5)}
.xb-roles[open] summary .caret{transform:rotate(180deg)}
.xb-roles summary .spacer{flex:1}
.xb-roles .rlist{padding:0 11px 10px;display:flex;flex-direction:column;gap:7px}
.xb-role-item{display:flex;gap:8px;align-items:flex-start;border-top:1px dashed var(--dsw-alias-border-l1,rgba(255,255,255,.08));padding-top:7px}
.xb-role-item .av{flex:none;width:24px;height:24px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;background:var(--dsw-alias-bg-layer-2,#282b36);color:#c3b9ff}
.xb-role-item .rv{flex:1;min-width:0}
.xb-role-item .rn{font-size:11.5px;font-weight:750;color:var(--dsw-alias-label-primary,#e6e9f1);display:flex;align-items:center;gap:5px}
.xb-role-item .rt{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary,#b9c0cf);margin-top:1px}
.xb-role-item.fail .av{background:color-mix(in srgb,#f59e0b 18%,transparent);color:#ffd08a}
.xb-next{border-radius:12px;padding:10px 12px;background:linear-gradient(135deg,color-mix(in srgb,#7b61ff 13%,var(--dsw-alias-bg-layer-1,#1d1f27)),var(--dsw-alias-bg-layer-1,#1d1f27));border:1px solid color-mix(in srgb,#7b61ff 30%,transparent)}
.xb-next .nt{font-size:10.5px;font-weight:800;letter-spacing:.06em;color:#b9adff;text-transform:uppercase;display:flex;align-items:center;gap:5px}
.xb-next .nq{font-size:12.8px;font-weight:650;line-height:1.55;color:var(--dsw-alias-label-primary,#eef0f6);margin-top:4px}
.xb-footnote{font-size:10.8px;line-height:1.55;color:var(--dsw-alias-label-secondary,#7f889c);text-align:center;padding:2px 8px 6px}
.xb-header-util{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 9px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary,#aab2c2);font-size:12px;font-weight:650;cursor:pointer;position:relative;transition:background .12s,color .12s;white-space:nowrap;flex:none}
.xb-header-util:hover{background:var(--dsw-alias-bg-layer-2,#262933);color:var(--dsw-alias-label-primary,#e9ebf2)}
.xb-header-util .hd{position:absolute;top:5px;right:5px;width:6px;height:6px;border-radius:50%;background:linear-gradient(135deg,#7b61ff,#4f8dff);box-shadow:0 0 0 2px var(--dsw-alias-bg-base,#15161c)}
.xb-header-util.active{color:#c2b8ff;background:color-mix(in srgb,#7b61ff 13%,transparent)}
@media (max-width:520px){
  .xb-head{padding:8px 9px 7px}
  .xb-stage{padding:6px}
  .xb-statusbar{padding:0 9px}
  .xb-sel-thumb{width:120px}
  .xb-guide-body{padding:9px}
}
`;
    function StyleTag() { return h('style', { 'data-xb-studio': '1' }, CSS); }

    /* ============================== 通用工具 ============================== */
    async function discoverBase() {
      if (_base) return _base;
      if (_discovering) return _discovering;
      _discovering = (async () => {
        const probes = [];
        for (let i = 0; i < PORT_COUNT; i++) {
          const p = PORT_START + i;
          probes.push((async () => {
            const ctrl = new AbortController();
            const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 900);
            try {
              const r = await fetch(`http://127.0.0.1:${p}/api/health`, { signal: ctrl.signal, cache: 'no-store' });
              if (!r.ok) return null;
              const j = await r.json();
              if (j && j.ok && j.app === 'xiaobao-studio') return `http://127.0.0.1:${p}`;
            } catch (e) { /* closed port / not ours */ } finally { clearTimeout(timer); }
            return null;
          })());
        }
        try {
          const first = await Promise.any(probes.map((pr) => pr.then((x) => { if (!x) throw new Error('no'); return x; })));
          _base = first;
          return first;
        } catch (e) { return null; }
      })();
      try { return await _discovering; } finally { _discovering = null; }
    }
    async function baseViaCommand(ctx, sessionId) {
      try {
        if (!ctx || !ctx.remote || !ctx.remote.commands || typeof ctx.remote.commands.execute !== 'function') return null;
        const r = await ctx.remote.commands.execute(sessionId, '/xb-game info', []);
        if (r && r.ok && r.value && r.value.result && r.value.result.kind === 'success') {
          const j = JSON.parse(r.value.result.text || '{}');
          if (j && j.baseUrl) { _base = j.baseUrl; return j.baseUrl; }
        }
      } catch (e) { /* ignore */ }
      return null;
    }
    function workspaceOf(ctx, sessionId) {
      try {
        const sessions = (ctx && ctx.get && ctx.get('sessions')) || (ctx && ctx.sessions);
        const snap = sessions && sessions.list && typeof sessions.list.getSnapshot === 'function' ? sessions.list.getSnapshot() : null;
        const s = snap && snap.byId ? snap.byId[sessionId] : null;
        if (s && s.cwd) return s.cwd;
      } catch (e) { /* ignore */ }
      return null;
    }
    async function apiJson(base, path, { method = 'GET', body, timeout = 0, signal } = {}) {
      let timer = null; let ctrl = null;
      if (timeout > 0) { ctrl = new AbortController(); timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, timeout); }
      try {
        const res = await fetch(base + path, {
          method,
          headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: signal || (ctrl ? ctrl.signal : undefined),
          cache: 'no-store',
        });
        let txt = '';
        try { txt = await res.text(); } catch (e) { txt = ''; }
        let j = null;
        try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
        if (!j) throw new Error(`工作台服务返回异常（HTTP ${res.status}）`);
        if (!res.ok || j.ok === false) {
          const err = new Error(j.error || `请求失败（HTTP ${res.status}）`);
          err.code = j.code; err.data = j; throw err;
        }
        return j;
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error('请求超时，请稍后重试');
        throw e;
      } finally { if (timer) clearTimeout(timer); }
    }
    async function copyText(text) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* fallback */ }
      try {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        const ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (e) { return false; }
    }
    function insertDraft(ctx, sessionId, text) {
      try {
        const conversation = ctx && ctx.get ? ctx.get('conversation') : null;
        const sessions = (ctx && ctx.get && ctx.get('sessions')) || (ctx && ctx.sessions);
        const binding = sessions && typeof sessions.binding === 'function' ? sessions.binding(sessionId) : null;
        if (conversation && conversation.input && typeof conversation.input.requestDraftInitialization === 'function' && binding) {
          const r = conversation.input.requestDraftInitialization(binding, { prompt: text, whenDraftExists: 'append' });
          return r === 'applied';
        }
      } catch (e) { try { console.warn('[xb-studio] insertDraft failed', e); } catch (e2) {} }
      return false;
    }
    function timeAgo(iso) {
      const t = Date.parse(iso || '');
      if (!t) return '';
      const d = Math.max(0, Date.now() - t);
      if (d < 45000) return '刚刚';
      if (d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
      if (d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
      return Math.floor(d / 86400000) + ' 天前';
    }
    function clockOf(iso) {
      const t = Date.parse(iso || '');
      if (!t) return '';
      const d = new Date(t);
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
    function triggerInfo(trigger, t) {
      const raw = String(trigger || 'manual');
      const s = raw.replace(/^auto:/, '');
      let key = 'guide.trigger.manual';
      let detail = '';
      if (s === 'manual' || s === 'tool:game_director') key = 'guide.trigger.manual';
      else if (s.includes('首次打开')) key = 'guide.trigger.first';
      else if (s.includes('AI 快速修改')) { key = 'guide.trigger.quick'; }
      else if (s.includes('视频')) { key = 'guide.trigger.video'; }
      else if (s.startsWith('tool:')) { key = 'guide.trigger.tool'; detail = s.slice(5); }
      else if (s.includes('验收') || s.includes('构建')) key = 'guide.trigger.autoBuild';
      else if (s.includes('源码')) key = 'guide.trigger.autoSource';
      else if (s.includes('更新')) key = 'guide.trigger.changed';
      return { text: tx(t, key) + (detail ? ' · ' + detail : ''), auto: raw.startsWith('auto:') };
    }
    function sourceInfo(review, t) {
      const s = String((review && review.source) || '');
      if (s.startsWith('multi-agent-partial')) return { key: 'guide.source.partial', tone: 'violet' };
      if (s.startsWith('multi-agent')) return { key: 'guide.source.multi', tone: 'violet' };
      if (s === 'roles+heuristic' || s === 'role-fallback') return { key: 'guide.source.rolefallback', tone: 'amber' };
      return { key: 'guide.source.heuristic', tone: 'gray' };
    }
    function modelShort(model) {
      const s = String(model || '');
      if (!s) return '';
      const parts = s.split('/');
      return parts[parts.length - 1].replace(/\s*·.*$/, '');
    }
    function hitText(hit) {
      if (!hit) return '未命中元素';
      if (hit.kind === 'element') {
        const label = hit.label ? `「${hit.label}」` : '';
        const kind = hit.button ? '按钮' : (hit.label ? '文字' : '元素');
        const path = hit.path || hit.name || '';
        return `${kind} ${label}${path ? ' · ' + path : ''}`.trim();
      }
      if (hit.kind === 'region') return '区域（未命中按钮/文字节点）';
      return hit.note || '区域';
    }
    function fmtRect(rect, px) {
      if (!rect) return '';
      const r = (v) => (Math.round(Number(v || 0) * 100) / 100).toFixed(2);
      const p = px && px.w ? `（约 ${Math.round(px.w)}×${Math.round(px.h)}px）` : '';
      return `x=${r(rect.x)} y=${r(rect.y)} w=${r(rect.w)} h=${r(rect.h)}${p}`;
    }
    function absUrl(base, p) { if (!p) return ''; if (/^https?:\/\//i.test(p)) return p; return base + p; }

    /* ============================== 数据 Hook ============================== */
    function useStudio(ctx, sessionId, { pollMs = 2200 } = {}) {
      const [base, setBase] = useState(null);
      const [state, setState] = useState(null);
      const [review, setReview] = useState(null);
      const [reviews, setReviews] = useState([]);
      const [phase, setPhase] = useState('loading');
      const [error, setError] = useState(null);
      const [actionBusy, setActionBusy] = useState(null);
      const baseRef = useRef(null);
      const stateRef = useRef(null);
      const reviewIdRef = useRef(null);
      const projectIdRef = useRef(null);
      const aliveRef = useRef(true);

      useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);

      const pullReview = useCallback(async (b, st) => {
        if (!st || !st.project) return;
        try {
          const qs = new URLSearchParams({ sessionId: String(sessionId), project: st.project.id });
          const j = await apiJson(b, '/api/review?' + qs.toString(), { timeout: 25000 });
          if (!aliveRef.current) return;
          if (j.review) { reviewIdRef.current = j.review.id; setReview(j.review); }
          setReviews(Array.isArray(j.reviews) ? j.reviews : []);
        } catch (e) { /* 评审拉取失败不阻塞预览 */ }
      }, [sessionId]);

      const applyState = useCallback(async (st) => {
        if (!aliveRef.current || !st) return;
        const newPid = st.project ? st.project.id : null;
        if (newPid !== projectIdRef.current) {
          projectIdRef.current = newPid;
          reviewIdRef.current = null;
          if (aliveRef.current) { setReview(null); setReviews([]); }
        }
        stateRef.current = st;
        if (aliveRef.current) { setState(st); setPhase('ready'); setError(null); }
        if (st.project) {
          try { localStorage.setItem(LS.project(sessionId), st.project.id); } catch (e) { /* ignore */ }
          if (st.review && st.review.id !== reviewIdRef.current) await pullReview(baseRef.current, st);
          else if (!st.review && reviewIdRef.current) { reviewIdRef.current = null; if (aliveRef.current) { setReview(null); setReviews([]); } }
        } else if (reviewIdRef.current) { reviewIdRef.current = null; if (aliveRef.current) { setReview(null); setReviews([]); } }
      }, [sessionId, pullReview]);

      const refresh = useCallback(async (opts = {}) => {
        try {
          if (!baseRef.current) {
            let b = opts.base || await discoverBase();
            if (!b) b = await baseViaCommand(ctx, sessionId);
            if (!b) throw new Error('找不到小宝游戏工作台服务（请确认插件已启用，或刷新页面）');
            baseRef.current = b;
            if (aliveRef.current) setBase(b);
          }
          const qs = new URLSearchParams({ sessionId: String(sessionId) });
          const ws = workspaceOf(ctx, sessionId);
          if (ws) qs.set('workspace', ws);
          const st = await apiJson(baseRef.current, '/api/state?' + qs.toString(), { timeout: 20000 });
          await applyState(st);
          return st;
        } catch (e) {
          if (aliveRef.current) { setError(String((e && e.message) || e)); setPhase((p) => (p === 'ready' ? p : 'error')); }
          return null;
        }
      }, [ctx, sessionId, applyState]);

      useEffect(() => {
        refresh();
        const timer = setInterval(() => { try { if (document.visibilityState !== 'hidden') refresh().catch(() => {}); } catch (e) { /* ignore */ } }, pollMs);
        return () => clearInterval(timer);
      }, [refresh, pollMs]);

      const runReview = useCallback(async (focus = '') => {
        if (!baseRef.current || !stateRef.current || !stateRef.current.project) return null;
        if (aliveRef.current) setActionBusy('review');
        try {
          const j = await apiJson(baseRef.current, '/api/review', { method: 'POST', body: { sessionId: String(sessionId), projectId: stateRef.current.project.id, focus: focus || '' }, timeout: 0 });
          if (j.review) {
            reviewIdRef.current = j.review.id;
            if (aliveRef.current) {
              setReview(j.review);
              setReviews((prev) => [{ id: j.review.id, createdAt: j.review.createdAt, headline: j.review.headline, trigger: j.review.trigger, source: j.review.source, options: (j.review.options || []).length }, ...prev.filter((x) => x.id !== j.review.id)].slice(0, 12));
              setError(null);
            }
          }
          await refresh();
          return j.review || null;
        } catch (e) {
          if (aliveRef.current) setError(String((e && e.message) || e));
          return null;
        } finally { if (aliveRef.current) setActionBusy(null); }
      }, [ctx, sessionId, refresh]);

      const selectProject = useCallback(async (projectId) => {
        if (!baseRef.current) return;
        try {
          await apiJson(baseRef.current, '/api/select-project', { method: 'POST', body: { sessionId: String(sessionId), projectId } });
          try { localStorage.setItem(LS.project(sessionId), projectId); } catch (e) { /* ignore */ }
          projectIdRef.current = null;
          reviewIdRef.current = null;
          await refresh();
        } catch (e) { if (aliveRef.current) setError(String((e && e.message) || e)); }
      }, [ctx, sessionId, refresh]);

      const call = useCallback(async (path, body, { busy = null, timeout = 0 } = {}) => {
        if (!baseRef.current) throw new Error('工作台服务尚未就绪');
        if (busy && aliveRef.current) setActionBusy(busy);
        try { return await apiJson(baseRef.current, path, { method: 'POST', body, timeout }); }
        finally { if (busy && aliveRef.current) setActionBusy(null); }
      }, []);

      return { base, state, review, reviews, phase, error, actionBusy, refresh, runReview, selectProject, call, setActionBusy };
    }

    /* 顶部「游戏」入口用：轻量状态（只关心是否有工程 + 评审是否有更新） */
    function useHeaderProbe(ctx, sessionId) {
      const [info, setInfo] = useState({ ready: false, hasProject: false, title: '', projectId: '', reviewId: '', headline: '' });
      const aliveRef = useRef(true);
      useEffect(() => {
        aliveRef.current = true;
        let baseRef = null; let timer = null;
        const tick = async () => {
          try {
            if (!baseRef) { baseRef = await discoverBase(); if (!baseRef) baseRef = await baseViaCommand(ctx, sessionId); }
            if (!baseRef) return;
            const qs = new URLSearchParams({ sessionId: String(sessionId) });
            const ws = workspaceOf(ctx, sessionId); if (ws) qs.set('workspace', ws);
            const st = await apiJson(baseRef, '/api/state?' + qs.toString(), { timeout: 15000 });
            if (!aliveRef.current) return;
            setInfo({ ready: true, hasProject: !!st.project, title: st.project ? st.project.title : '', projectId: st.project ? st.project.id : '', reviewId: st.review ? st.review.id : '', headline: st.review ? st.review.headline : '' });
          } catch (e) { /* ignore */ }
        };
        tick();
        timer = setInterval(() => { try { if (document.visibilityState !== 'hidden') tick(); } catch (e) {} }, 4000);
        return () => { aliveRef.current = false; clearInterval(timer); };
      }, [ctx, sessionId]);
      return info;
    }

    /* ============================== 游戏预览面板 ============================== */
    function PreviewBody(props) {
      const { sessionId, t, ctx, openGuide } = props;
      const studio = useStudio(ctx, sessionId);
      const { base, state, phase, error, actionBusy, refresh, selectProject, call } = studio;
      const project = state ? state.project : null;
      const reviewMeta = state ? state.review : null;

      const [reloadNonce, setReloadNonce] = useState(0);
      const [device, setDevice] = useState('auto');
      const [selMode, setSelMode] = useState(false);
      const [hover, setHover] = useState(null);
      const [drag, setDrag] = useState(null);
      const [dialog, setDialog] = useState(null);
      const [instr, setInstr] = useState('');
      const [dialogError, setDialogError] = useState(null);
      const [toast, setToast] = useState(null);
      const [shell, setShell] = useState({ ready: false, status: null, error: null });
      const [autoOn, setAutoOn] = useState(false);
      const [recordMenu, setRecordMenu] = useState(false);
      const [moreMenu, setMoreMenu] = useState(false);
      const [recWithReview, setRecWithReview] = useState(true);
      const [recSecondsUsed, setRecSecondsUsed] = useState(8);
      const [videoOpen, setVideoOpen] = useState(false);
      const [videoLoading, setVideoLoading] = useState(false);
      const [quickResult, setQuickResult] = useState(null);
      const [quickElapsed, setQuickElapsed] = useState(0);
      const [localBusy, setLocalBusy] = useState(null);
      const [seenReview, setSeenReview] = useState(() => { try { return localStorage.getItem(LS.seenReview(sessionId)) || ''; } catch (e) { return ''; } });
      const [dismissed, setDismissed] = useState({});
      const [stageBox, setStageBox] = useState({ w: 0, h: 0 });

      const iframeRef = useRef(null);
      const overlayRef = useRef(null);
      const stageRef = useRef(null);
      const pendingRef = useRef(new Map());
      const seqRef = useRef(0);
      const dragRef = useRef(null);
      const hoverRef = useRef({ at: 0, x: -1, y: -1 });
      const toastTimer = useRef(null);
      const prevStampRef = useRef('');
      const firstStampRef = useRef(true);
      const prevReviewRef = useRef('');
      const aliveRef = useRef(true);
      const autoOnRef = useRef(false);
      useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; if (toastTimer.current) clearTimeout(toastTimer.current); }; }, []);
      useEffect(() => { autoOnRef.current = autoOn; }, [autoOn]);

      const showToast = useCallback((text, kind = 'ok') => {
        if (!aliveRef.current) return;
        setToast({ text, kind });
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => { if (aliveRef.current) setToast(null); }, 4000);
      }, []);

      const buildStamp = project ? ((project.stamps && project.stamps.buildStamp) || '0') : '0';
      const iframeSrc = project && project.hasBuild ? `${project.previewUrl}?v=${encodeURIComponent(buildStamp)}${reloadNonce ? '&r=' + reloadNonce : ''}` : '';

      /* ---------- postMessage 与壳页通信 ---------- */
      const postShell = useCallback((type, payload = {}, timeoutMs = 9000) => new Promise((resolve, reject) => {
        const win = iframeRef.current && iframeRef.current.contentWindow;
        if (!win) { reject(new Error(tx(t, 'preview.shellNotReady'))); return; }
        const id = 'q' + (++seqRef.current);
        const timer = setTimeout(() => { pendingRef.current.delete(id); reject(new Error('预览响应超时')); }, timeoutMs);
        pendingRef.current.set(id, {
          resolve: (v) => { clearTimeout(timer); resolve(v); },
          reject: (e) => { clearTimeout(timer); reject(e); },
        });
        try { win.postMessage({ source: 'xb-parent', id, type, ...payload }, '*'); } catch (e) { clearTimeout(timer); pendingRef.current.delete(id); reject(e); }
      }), [t]);

      useEffect(() => {
        const onMsg = (ev) => {
          const d = ev.data;
          if (!d || typeof d !== 'object' || d.source !== 'xb-shell') return;
          if (d.id && pendingRef.current.has(d.id)) {
            const p = pendingRef.current.get(d.id); pendingRef.current.delete(d.id);
            if (d.ok === false) p.reject(new Error(d.error || '预览操作失败')); else p.resolve(d);
            return;
          }
          if (d.type === 'ready') setShell((s) => ({ ...s, ready: true, error: null, status: d.status || s.status }));
          else if (d.type === 'status' && d.status) setShell((s) => ({ ...s, ready: true, status: d.status }));
          else if (d.type === 'error') setShell((s) => ({ ...s, ready: false, error: d.message || tx(t, 'preview.gameError') }));
          else if (d.type === 'game-error') setShell((s) => ({ ...s, gameError: d.message || 'script error' }));
        };
        window.addEventListener('message', onMsg);
        return () => window.removeEventListener('message', onMsg);
      }, [t]);

      /* ---------- 预览帧尺寸自适应 ---------- */
      useEffect(() => {
        const el = stageRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver((entries) => {
          const r = entries[0] && entries[0].contentRect;
          if (r) setStageBox({ w: r.width, h: r.height });
        });
        ro.observe(el);
        try { const r = el.getBoundingClientRect(); setStageBox({ w: r.width, h: r.height }); } catch (e) { /* ignore */ }
        return () => ro.disconnect();
      }, [project ? project.id : null, phase]);

      /* ---------- 换工程/换构建 → 重置预览状态 ---------- */
      useEffect(() => {
        pendingRef.current.clear();
        setShell({ ready: false, status: null, error: null });
        setHover(null); setDrag(null); setSelMode(false);
        setAutoOn(false);
        dragRef.current = null;
      }, [iframeSrc]);

      useEffect(() => {
        setSelMode(false); setDialog(null); setDialogError(null); setHover(null); setDrag(null);
        setQuickResult(null); setAutoOn(false); setDevice('auto'); setVideoOpen(false); setRecordMenu(false); setMoreMenu(false);
      }, [project ? project.id : null]);

      useEffect(() => {
        if (!project) return;
        if (prevStampRef.current && prevStampRef.current !== buildStamp) {
          if (firstStampRef.current) { /* first */ } else {
            const wasAuto = autoOnRef.current;
            showToast(wasAuto ? tx(t, 'preview.reloadAuto') + ' · ' + tx(t, 'preview.auto.on') : tx(t, 'preview.reloadAuto'), 'ok');
          }
        }
        if (buildStamp && buildStamp !== '0') firstStampRef.current = false;
        prevStampRef.current = buildStamp;
      }, [buildStamp, project, showToast, t]);

      /* ---------- 新评审提示 ---------- */
      useEffect(() => {
        if (!reviewMeta || !reviewMeta.id) return;
        if (prevReviewRef.current && prevReviewRef.current !== reviewMeta.id) {
          setDismissed((d) => ({ ...d, review: false }));
        }
        prevReviewRef.current = reviewMeta.id;
      }, [reviewMeta]);

      /* ---------- 自动演示结束检测 ---------- */
      useEffect(() => {
        if (!autoOn || !shell.status) return;
        if (shell.status.scene === 'result') { setAutoOn(false); try { postShell('auto', { on: false }).catch(() => {}); } catch (e) { /* ignore */ } }
      }, [autoOn, shell.status, postShell]);

      /* ---------- Quick edit 计时 ---------- */
      const quickRunning = actionBusy === 'quick';
      useEffect(() => {
        if (!quickRunning) { setQuickElapsed(0); return undefined; }
        const t0 = Date.now();
        const iv = setInterval(() => { if (aliveRef.current) setQuickElapsed(Math.floor((Date.now() - t0) / 1000)); }, 500);
        return () => clearInterval(iv);
      }, [quickRunning]);

      /* ---------- 预览选区：命中/框选/截图 ---------- */
      const normOf = useCallback((clientX, clientY) => {
        const r = overlayRef.current ? overlayRef.current.getBoundingClientRect() : null;
        if (!r || !r.width || !r.height) return null;
        const c = (v) => Math.max(0, Math.min(1, v));
        return { x: c((clientX - r.left) / r.width), y: c((clientY - r.top) / r.height) };
      }, []);

      const finishSelection = useCallback(async (rect, hit, crop, status) => {
        if (!project) return;
        if (!crop || crop.error || !crop.dataUrl) { showToast((crop && crop.error) || '截图失败', 'err'); return; }
        setLocalBusy('saving');
        try {
          const j = await call('/api/selection', {
            sessionId: String(sessionId), projectId: project.id, imageDataUrl: crop.dataUrl,
            selection: { rect, pixel: { w: crop.width, h: crop.height }, hit, status },
          });
          const sel = j.selection;
          if (!aliveRef.current) return;
          setDialog({ ...sel, cropDataUrl: crop.dataUrl, rect, pixel: { w: crop.width, h: crop.height }, hit, status });
          setInstr(''); setDialogError(null);
          setSelMode(false);
        } catch (e) { showToast((e && e.message) || tx(t, 'preview.selectionSaveFail'), 'err'); }
        finally { if (aliveRef.current) setLocalBusy(null); }
      }, [project, call, sessionId, showToast, t]);

      const selectAt = useCallback(async (nx, ny) => {
        try {
          const res = await postShell('hit', { x: nx, y: ny });
          const hit = res.hit || null;
          let rect = null;
          if (hit && hit.kind === 'element' && hit.rect) rect = hit.rect;
          else { const w = 0.26, h = 0.2; rect = { x: Math.max(0, Math.min(1 - w, nx - w / 2)), y: Math.max(0, Math.min(1 - h, ny - h / 2)), w, h }; }
          let crop = res.crop;
          if (!crop || crop.error || !crop.dataUrl) { const cr = await postShell('crop', { rect }); crop = cr.crop; }
          await finishSelection(rect, hit, crop, res.status || (shell.status || null));
        } catch (e) { showToast((e && e.message) || '选择失败', 'err'); }
      }, [postShell, finishSelection, shell.status, showToast]);

      const selectDrag = useCallback(async (rect) => {
        try {
          const res = await postShell('hit', { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, rect });
          await finishSelection(rect, res.hit || null, res.crop, res.status || (shell.status || null));
        } catch (e) { showToast((e && e.message) || '选择失败', 'err'); }
      }, [postShell, finishSelection, shell.status, showToast]);

      const onOverlayDown = useCallback((e) => {
        if (!selMode || dialog || localBusy || actionBusy) return;
        if (e.button !== 0) return;
        e.preventDefault();
        const p = normOf(e.clientX, e.clientY);
        if (!p) return;
        dragRef.current = { sx: e.clientX, sy: e.clientY, nx: p.x, ny: p.y, moved: false };
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        setHover(null);
        setDrag({ x: p.x, y: p.y, w: 0, h: 0 });
      }, [selMode, dialog, localBusy, actionBusy, normOf]);

      const onOverlayMove = useCallback((e) => {
        if (!selMode || dialog) return;
        const ds = dragRef.current;
        if (ds) {
          const dx = e.clientX - ds.sx, dy = e.clientY - ds.sy;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) ds.moved = true;
          const p = normOf(e.clientX, e.clientY);
          if (!p) return;
          setDrag({ x: Math.min(ds.nx, p.x), y: Math.min(ds.ny, p.y), w: Math.abs(p.x - ds.nx), h: Math.abs(p.y - ds.ny) });
          return;
        }
        if (localBusy || actionBusy) return;
        const now = performance.now();
        const p = normOf(e.clientX, e.clientY);
        if (!p) return;
        if (now - hoverRef.current.at < 110 && Math.abs(p.x - hoverRef.current.x) < 0.004 && Math.abs(p.y - hoverRef.current.y) < 0.004) return;
        hoverRef.current = { at: now, x: p.x, y: p.y };
        postShell('hit', { x: p.x, y: p.y }, 3000).then((res) => {
          if (!aliveRef.current || dragRef.current) return;
          if (res && res.hit && res.hit.kind === 'element' && res.hit.rect) setHover(res.hit);
          else setHover(null);
        }).catch(() => {});
      }, [selMode, dialog, localBusy, actionBusy, normOf, postShell]);

      const onOverlayUp = useCallback((e) => {
        const ds = dragRef.current;
        if (!ds) return;
        dragRef.current = null;
        try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        const p = normOf(e.clientX, e.clientY);
        const d = drag;
        setDrag(null);
        if (!p) return;
        if (!ds.moved) { selectAt(p.x, p.y); return; }
        const rect = { x: Math.min(ds.nx, p.x), y: Math.min(ds.ny, p.y), w: Math.abs(p.x - ds.nx), h: Math.abs(p.y - ds.ny) };
        if (rect.w < 0.012 || rect.h < 0.012) { selectAt(p.x, p.y); return; }
        selectDrag(rect);
      }, [normOf, drag, selectAt, selectDrag]);

      const onOverlayLeave = useCallback(() => { if (!dragRef.current) setHover(null); }, []);

      /* ---------- 工具栏动作 ---------- */
      const toggleAuto = useCallback(async () => {
        if (!shell.ready) { showToast(tx(t, 'preview.shellNotReady'), 'err'); return; }
        const next = !autoOn;
        try { await postShell('auto', { on: next }); setAutoOn(next); }
        catch (e) { showToast((e && e.message) || '自动演示启动失败', 'err'); }
      }, [shell.ready, autoOn, postShell, showToast, t]);

      const doRebuild = useCallback(async () => {
        if (!project || actionBusy || localBusy) return;
        try {
          const r = await call('/api/build', { sessionId: String(sessionId), projectId: project.id }, { busy: 'build', timeout: 0 });
          if (r && r.ok) showToast(tx(t, 'preview.buildDone') + (r.delivery ? ' · ' + r.delivery : ''), 'ok');
          else showToast(tx(t, 'preview.buildFail') + (r && r.failures && r.failures.length ? '：' + r.failures.map((f) => f.name || f.code).join('、') : ''), 'err');
          await refresh();
        } catch (e) { showToast((e && e.message) || tx(t, 'preview.buildFail'), 'err'); }
      }, [project, actionBusy, localBusy, call, sessionId, refresh, showToast, t]);

      const doRecord = useCallback(async (seconds, withReview) => {
        setRecordMenu(false);
        if (!project || actionBusy || localBusy) return;
        setRecSecondsUsed(seconds);
        try {
          // 先只录制（快），拿到视频后立刻打开视频窗口；需要审片再单独调用审片接口并在窗口里显示进度
          const r = await call('/api/video', { sessionId: String(sessionId), projectId: project.id, seconds, review: false }, { busy: 'video', timeout: 0 });
          if (r && r.ok && r.video) {
            setVideoOpen(true);
            showToast(tx(t, 'preview.recordDone'), 'ok');
            await refresh();
            if (withReview) {
              setVideoLoading(true);
              try {
                const rv = await call('/api/video/review', { sessionId: String(sessionId), projectId: project.id, videoId: r.video.id }, { timeout: 0 });
                if (rv && rv.ok) { showToast('AI 审片完成', 'ok'); await refresh(); }
                else showToast((rv && rv.error) || 'AI 审片失败', 'err');
              } catch (e) { showToast((e && e.message) || 'AI 审片失败', 'err'); }
              finally { if (aliveRef.current) setVideoLoading(false); }
            }
          } else showToast((r && r.error) || tx(t, 'preview.recordFail'), 'err');
        } catch (e) { showToast((e && e.message) || tx(t, 'preview.recordFail'), 'err'); }
      }, [project, actionBusy, localBusy, call, sessionId, refresh, showToast, t]);

      const doVideoReview = useCallback(async (videoId) => {
        if (!project || videoLoading || actionBusy) return;
        setVideoLoading(true);
        try {
          const r = await call('/api/video/review', { sessionId: String(sessionId), projectId: project.id, videoId: videoId || '' }, { timeout: 0 });
          if (r && r.ok) { showToast('AI 审片完成', 'ok'); await refresh(); }
          else showToast((r && r.error) || 'AI 审片失败', 'err');
        } catch (e) { showToast((e && e.message) || 'AI 审片失败', 'err'); }
        finally { if (aliveRef.current) setVideoLoading(false); }
      }, [project, videoLoading, actionBusy, call, sessionId, refresh, showToast]);

      /* ---------- 选区对话框动作 ---------- */
      const promptSend = useCallback(async (mode) => {
        if (!project || !dialog || localBusy || actionBusy) return;
        const text = String(instr || '').trim();
        setDialogError(null);
        setLocalBusy(mode === 'send' ? 'send' : 'draft');
        try {
          if (mode === 'send') {
            try {
              const r = await call('/api/prompt', { sessionId: String(sessionId), projectId: project.id, kind: 'selection', selectionId: dialog.id, instruction: text, mode: 'send' }, { timeout: 30000 });
              if (aliveRef.current) { setDialog(null); setDialogError(null); }
              showToast(r.queued ? tx(t, 'preview.sentQueued') : tx(t, 'preview.sent'), 'violet');
            } catch (e) {
              if (e && e.code === 'E_NO_AGENT') {
                // 没有活的 Agent：退化为放入输入框
                const p = await call('/api/prompt', { sessionId: String(sessionId), projectId: project.id, kind: 'selection', selectionId: dialog.id, instruction: text, mode: 'prompt' }, { timeout: 15000 });
                const ok = insertDraft(ctx, sessionId, p.prompt);
                if (!ok) await copyText(p.prompt);
                if (aliveRef.current) setDialog(null);
                showToast(ok ? tx(t, 'preview.sendNoAgentFallback') : tx(t, 'preview.draftCopied'), 'ok');
              } else throw e;
            }
          } else {
            const p = await call('/api/prompt', { sessionId: String(sessionId), projectId: project.id, kind: 'selection', selectionId: dialog.id, instruction: text, mode: 'prompt' }, { timeout: 15000 });
            const ok = insertDraft(ctx, sessionId, p.prompt);
            if (!ok) await copyText(p.prompt);
            if (aliveRef.current) setDialog(null);
            showToast(ok ? tx(t, 'preview.draftDone') : tx(t, 'preview.draftCopied'), 'ok');
          }
        } catch (e) {
          if (aliveRef.current) setDialogError({ title: '发送失败', message: String((e && e.message) || e) });
        } finally { if (aliveRef.current) setLocalBusy(null); }
      }, [project, dialog, localBusy, actionBusy, instr, call, sessionId, showToast, t, ctx]);

      const promptCopy = useCallback(async () => {
        if (!project || !dialog) return;
        try {
          const p = await call('/api/prompt', { sessionId: String(sessionId), projectId: project.id, kind: 'selection', selectionId: dialog.id, instruction: String(instr || '').trim(), mode: 'prompt' }, { timeout: 15000 });
          const ok = await copyText(p.prompt);
          showToast(ok ? tx(t, 'preview.copyDone') : tx(t, 'common.copy') + '失败', ok ? 'ok' : 'err');
        } catch (e) { showToast((e && e.message) || '复制失败', 'err'); }
      }, [project, dialog, instr, call, sessionId, showToast, t]);

      const runQuickEdit = useCallback(async () => {
        if (!project || !dialog || actionBusy || localBusy) return;
        const text = String(instr || '').trim() || '让这里更清晰、更协调、更有质感，保持现有风格与操作不变';
        setDialogError(null);
        try {
          const r = await call('/api/quick-edit', { sessionId: String(sessionId), projectId: project.id, selectionId: dialog.id, instruction: text }, { busy: 'quick', timeout: 0 });
          if (r && r.ok) {
            if (aliveRef.current) { setDialog(null); setDialogError(null); setQuickResult({ ...r, at: Date.now() }); }
            showToast(tx(t, 'preview.quickResult'), 'ok');
            await refresh();
          } else {
            const code = (r && r.code) || 'E_FAIL';
            let title = tx(t, 'preview.quickFail');
            if (code === 'NEED_SPEC_UPDATE' || code === 'NEED_AGENT') title = tx(t, 'preview.quickNeedSpec');
            const detail = r && r.rollback ? tx(t, 'preview.quickRolledBack') : (r && r.restored ? (r.restored.ok === false ? tx(t, 'preview.quickRolledBackFail') : tx(t, 'preview.quickRolledBack')) : '');
            if (aliveRef.current) setDialogError({ title, message: (r && r.error) || '', hint: (r && (r.hint || r.specHint)) || '', detail, code, canUseAgent: true });
            await refresh();
          }
        } catch (e) {
          if (aliveRef.current) setDialogError({ title: tx(t, 'preview.quickFail'), message: String((e && e.message) || e), canUseAgent: false });
        }
      }, [project, dialog, actionBusy, localBusy, instr, call, sessionId, refresh, showToast, t]);

      /* ---------- 键盘 ---------- */
      useEffect(() => {
        const onKey = (e) => {
          if (e.key !== 'Escape') return;
          if (actionBusy === 'quick' || localBusy) return;
          if (videoOpen) { setVideoOpen(false); return; }
          if (recordMenu) { setRecordMenu(false); return; }
          if (moreMenu) { setMoreMenu(false); return; }
          if (dialog) { setDialog(null); setDialogError(null); return; }
          if (selMode) { setSelMode(false); setHover(null); setDrag(null); dragRef.current = null; }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [actionBusy, localBusy, videoOpen, recordMenu, moreMenu, dialog, selMode]);

      /* ---------- 点击外部关闭录制菜单 ---------- */
      useEffect(() => {
        if (!recordMenu && !moreMenu) return undefined;
        const onDoc = (ev) => {
          try {
            if (ev.target && ev.target.closest && ev.target.closest('.xb-pop, .xb-rec-btn, .xb-more-btn, .xb-select')) return;
          } catch (e) { /* ignore */ }
          setRecordMenu(false); setMoreMenu(false);
        };
        document.addEventListener('mousedown', onDoc, true);
        return () => document.removeEventListener('mousedown', onDoc, true);
      }, [recordMenu, moreMenu]);

      /* ---------- 计算派生数据 ---------- */
      const aspect = device === 'landscape' ? 16 / 9 : device === 'portrait' ? 9 / 16 : (project && project.orientation === 'portrait' ? 9 / 16 : 16 / 9);
      const pad = stageBox.w && stageBox.w < 420 ? 12 : 20;
      const availW = Math.max(60, (stageBox.w || 0) - pad), availH = Math.max(60, (stageBox.h || 0) - pad);
      let fw = 0, fh = 0;
      if (stageBox.w && stageBox.h) {
        fw = availW; fh = availW / aspect;
        if (fh > availH) { fh = availH; fw = availH * aspect; }
      }
      const frameStyle = fw ? { width: Math.round(fw) + 'px', height: Math.round(fh) + 'px' } : { width: '100%', aspectRatio: String(aspect) };
      const status = shell.status || {};
      const live = shell.ready;
      const hasNewReview = !!(reviewMeta && reviewMeta.id && reviewMeta.id !== seenReview && !dismissed.review);
      const showStale = !!(project && project.engine === 'cocos' && project.staleBuild);
      const videos = (state && Array.isArray(state.videos)) ? state.videos : [];
      const latestVideo = videos.length ? videos[0] : null;
      const videoBase = base && project && latestVideo ? `${base}/media/${project.id}/videos/${latestVideo.id}/` : '';
      const selRect = drag || null;
      const selHint = hover ? tx(t, 'preview.hintHover', { name: (hover.label || hover.name || '元素') }) : tx(t, 'preview.hint');
      const sceneText = status.sceneLabel || (status.generic ? '运行中' : '加载中');
      const statusText = status.status ? (tx(t, 'preview.status.' + status.status) || status.status) : (status.generic ? '' : '');
      const quickResultBanner = quickResult && quickResult.ok && !dismissed.quick;

      const markSeenReview = () => {
        if (reviewMeta && reviewMeta.id) {
          setSeenReview(reviewMeta.id);
          try { localStorage.setItem(LS.seenReview(sessionId), reviewMeta.id); } catch (e) { /* ignore */ }
        }
        setDismissed((d) => ({ ...d, review: true }));
      };

      /* ---------- 空态 / 加载 ---------- */
      if (phase === 'loading' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          h('div', { className: 'xb-head' }, h('div', { className: 'xb-row' }, h('div', { className: 'xb-skel h16', style: { width: '42%' } }), h('div', { className: 'xb-grow' }), h('div', { className: 'xb-skel', style: { width: 70 } }))),
          h('div', { className: 'xb-stage-wrap' }, h('div', { className: 'xb-stage' }, h('div', { className: 'xb-spinner' }))),
        );
      }
      if (phase === 'error' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'ico' }, h(Icon, { name: 'alert', size: 22 })),
            h('div', { className: 't' }, '工作台暂时连不上'),
            h('div', { className: 'd' }, error || '请确认小宝游戏引擎插件已启用，或刷新页面重试。'),
            h('button', { className: 'xb-btn primary', onClick: () => refresh() }, h(Icon, { name: 'refresh', size: 13 }), '重试'),
          ));
      }
      if (state && !project) {
        const ws = state.workspace || workspaceOf(ctx, sessionId) || '';
        return h('div', { className: 'xb-root' }, h(StyleTag),
          h('div', { className: 'xb-head' },
            h('div', { className: 'xb-row' },
              h('div', { className: 'xb-project' }, h('span', { style: { fontWeight: 700, fontSize: 13 } }, '游戏工作台')),
            ),
          ),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'ico' }, h(Icon, { name: 'gamepad', size: 24 })),
            h('div', { className: 't' }, tx(t, 'preview.noProject.title')),
            h('div', { className: 'd', style: { marginBottom: 4 } }, tx(t, 'preview.noProject.desc')),
            ws ? h('div', { className: 'd' }, tx(t, 'preview.workspace'), '：', h('code', null, ws)) : null,
            h('button', {
              className: 'xb-btn violet', style: { marginTop: 6, height: 32, padding: '0 13px' },
              onClick: () => {
                const text = tx(t, 'preview.noProject.draft');
                const ok = insertDraft(ctx, sessionId, text);
                if (ok) showToast(tx(t, 'preview.draftDone'), 'ok'); else { copyText(text); showToast(tx(t, 'preview.draftCopied'), 'ok'); }
              },
            }, h(Icon, { name: 'sparkles', size: 14 }), tx(t, 'preview.noProject.cta')),
            h('div', { className: 'd', style: { marginTop: 4, fontSize: 11 } }, '提示：在对话里让 AI「用小宝游戏引擎做一个…」，或在工作区里放入已有游戏工程。'),
          ));
      }
      if (state && project && !project.hasBuild) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          h('div', { className: 'xb-head' },
            h('div', { className: 'xb-row' },
              h('div', { className: 'xb-project' },
                h('select', { className: 'xb-select', value: project.id, onChange: (e) => selectProject(e.target.value) }, (state.projects || []).map((p) => h('option', { key: p.id, value: p.id }, p.title))),
                h('span', { className: 'xb-tag violet' }, 'Cocos'),
              ),
              h('button', { className: 'xb-btn violet sm', onClick: openGuide }, h(Icon, { name: 'sparkles', size: 13 }), tx(t, 'preview.aiGuide')),
            ),
          ),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'ico' }, h(Icon, { name: 'hammer', size: 23 })),
            h('div', { className: 't' }, tx(t, 'preview.notBuilt.title')),
            h('div', { className: 'd' }, tx(t, 'preview.notBuilt.desc')),
            h('button', { className: 'xb-btn primary', style: { marginTop: 6, height: 32 }, disabled: !!actionBusy, onClick: doRebuild }, h(Icon, { name: actionBusy === 'build' ? 'loader' : 'hammer', size: 13, spin: actionBusy === 'build' }), actionBusy === 'build' ? tx(t, 'preview.building') : tx(t, 'preview.notBuilt.btn')),
            actionBusy === 'build' ? h('div', { className: 'xb-progress', style: { width: 220 } }, h('i')) : null,
          ));
      }

      const showStageVeil = (!!actionBusy && actionBusy !== 'review') && !(dialog && quickRunning);
      const veilText = actionBusy === 'build'
        ? { icon: 'hammer', title: tx(t, 'preview.building'), desc: '会重新构建产物并运行完整自检（数据/仿真/浏览器/视觉/审计）' }
        : actionBusy === 'video'
          ? { icon: 'video', title: tx(t, 'preview.recording', { s: recSecondsUsed }), desc: tx(t, 'preview.recordingDesc') }
          : null;

      return h('div', { className: 'xb-root' }, h(StyleTag),
        /* ---------- 头部：工程 + 工具 ---------- */
        h('div', { className: 'xb-head' },
          h('div', { className: 'xb-row' },
            h('div', { className: 'xb-project' },
              h('select', { className: 'xb-select', value: project.id, title: project.dir, onChange: (e) => selectProject(e.target.value), disabled: actionBusy === 'build' || actionBusy === 'quick' || actionBusy === 'video' },
                (state.projects || []).map((p) => h('option', { key: p.id, value: p.id }, `${p.title} · ${p.engine === 'cocos' ? 'Cocos' : 'HTML'}`))),
              h('span', { className: 'xb-tag ' + (project.engine === 'cocos' ? 'violet' : 'blue') }, project.engine === 'cocos' ? (project.runtime === 'generic-cocos' ? 'Cocos 通用' : 'Cocos') : 'HTML'),
              project.genre && project.genre !== 'unknown' ? h('span', { className: 'xb-tag gray' }, project.genre) : null,
            ),
            h('button', { className: 'xb-btn violet sm', onClick: openGuide, title: tx(t, 'preview.aiGuide'), style: { position: 'relative' } }, h(Icon, { name: 'sparkles', size: 13 }), tx(t, 'preview.aiGuide'), hasNewReview ? h('span', { style: { width: 6, height: 6, borderRadius: 99, background: '#7dffb0', marginLeft: 1, boxShadow: '0 0 0 2px rgba(125,255,176,.25)' } }) : null),
          ),
          h('div', { className: 'xb-row wrap', style: { gap: 5 } },
            h('button', {
              className: 'xb-btn sm' + (selMode ? ' active' : ''), disabled: !live || !!localBusy || !!actionBusy || !!dialog,
              title: tx(t, 'preview.select'),
              onClick: () => { if (!live) { showToast(tx(t, 'preview.shellNotReady'), 'err'); return; } setSelMode((v) => !v); setHover(null); setDrag(null); setDialogError(null); },
            }, h(Icon, { name: 'select', size: 12 }), selMode ? tx(t, 'preview.select.on') : tx(t, 'preview.select')),
            h('button', {
              className: 'xb-btn sm' + (autoOn ? ' active' : ''), disabled: !live || !!actionBusy || !!localBusy || !!dialog,
              title: tx(t, 'preview.auto'), onClick: toggleAuto,
            }, h(Icon, { name: autoOn ? 'stop' : 'play', size: 11 }), autoOn ? tx(t, 'preview.auto.on') : tx(t, 'preview.auto')),
            h('button', {
              className: 'xb-btn sm xb-iconbtn', disabled: !!actionBusy || !!localBusy || !!(state.busy && (state.busy.edit || state.busy.build)),
              title: tx(t, 'preview.rebuildLong'), onClick: doRebuild,
            }, h(Icon, { name: actionBusy === 'build' ? 'loader' : 'hammer', size: 13, spin: actionBusy === 'build' })),
            h('div', { style: { position: 'relative', display: 'inline-flex' } },
              h('button', {
                className: 'xb-btn sm xb-rec-btn' + (recordMenu ? ' active' : ''), disabled: !!actionBusy || !!localBusy,
                title: tx(t, 'preview.recordMenu'), onClick: () => { setRecordMenu((v) => !v); setMoreMenu(false); },
              }, h(Icon, { name: 'video', size: 12 }), tx(t, 'preview.record')),
              recordMenu ? h('div', { className: 'xb-pop', style: { right: 0, top: 33 } },
                h('div', { className: 'pop-title' }, tx(t, 'preview.recordMenu')),
                [5, 8, 12].map((s) => h('button', { key: s, className: 'pop-row', onClick: () => doRecord(s, recWithReview) }, h(Icon, { name: 'film', size: 12 }), `录制 ${s} 秒${s === 8 ? '（推荐）' : ''}`)),
                h('div', { className: 'pop-sep' }),
                h('label', { className: 'ck' }, h('input', { type: 'checkbox', checked: recWithReview, onChange: (e) => setRecWithReview(e.target.checked) }), tx(t, 'preview.recordReviewOpt')),
              ) : null,
            ),
            h('button', { className: 'xb-btn sm', disabled: !!actionBusy, title: tx(t, 'preview.video'), onClick: () => setVideoOpen(true) }, h(Icon, { name: 'film', size: 12 }), tx(t, 'preview.video'), videos.length ? h('span', { className: 'xb-tag gray', style: { height: 16, padding: '0 4px', marginLeft: 1 } }, String(videos.length)) : null),
            h('div', { style: { position: 'relative', display: 'inline-flex', marginLeft: 'auto' } },
              h('button', {
                className: 'xb-btn sm xb-iconbtn xb-more-btn' + (moreMenu ? ' active' : ''), disabled: !!actionBusy && actionBusy !== 'build',
                title: '更多：刷新 / 画面比例 / 在浏览器打开', onClick: () => { setMoreMenu((v) => !v); setRecordMenu(false); },
              }, h(Icon, { name: 'more', size: 14 })),
              moreMenu ? h('div', { className: 'xb-pop', style: { right: 0, top: 33, minWidth: 208 } },
                h('button', { className: 'pop-row', onClick: () => { setMoreMenu(false); setReloadNonce((n) => n + 1); showToast(tx(t, 'preview.reloadDone'), 'ok'); } }, h(Icon, { name: 'refresh', size: 12 }), tx(t, 'preview.reload')),
                h('button', { className: 'pop-row', disabled: !!actionBusy || !!localBusy, onClick: () => { setMoreMenu(false); doRebuild(); } }, h(Icon, { name: 'hammer', size: 12 }), tx(t, 'preview.rebuildLong')),
                h('button', { className: 'pop-row', onClick: () => { setMoreMenu(false); try { window.open(project.previewUrl + '?v=' + encodeURIComponent(buildStamp), '_blank', 'noopener'); } catch (e) { /* ignore */ } } }, h(Icon, { name: 'external', size: 12 }), '在浏览器打开预览'),
                h('div', { className: 'pop-sep' }),
                h('div', { className: 'pop-title' }, '画面比例'),
                h('div', { style: { padding: '2px 6px 4px' } },
                  h('select', { className: 'xb-select', style: { width: '100%', maxWidth: 'none' }, value: device, onChange: (e) => setDevice(e.target.value) },
                    h('option', { value: 'auto' }, tx(t, 'preview.device.auto')),
                    h('option', { value: 'landscape' }, tx(t, 'preview.device.landscape')),
                    h('option', { value: 'portrait' }, tx(t, 'preview.device.portrait')),
                  ),
                ),
              ) : null,
            ),
          ),
        ),
        /* ---------- 横幅 ---------- */
        hasNewReview ? h('div', { className: 'xb-banner violet' },
          h(Icon, { name: 'sparkles', size: 13 }),
          h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 } }, tx(t, 'preview.newReview') + '：' + (reviewMeta.headline || '')),
          h('button', { className: 'xb-btn xs violet', onClick: () => { markSeenReview(); openGuide(); } }, tx(t, 'preview.viewGuide')),
          h('button', { className: 'xb-btn xs ghost xb-iconbtn', style: { width: 22, height: 22 }, title: tx(t, 'common.close'), onClick: () => markSeenReview() }, h(Icon, { name: 'x', size: 11 })),
        ) : null,
        showStale && !(actionBusy === 'build') ? h('div', { className: 'xb-banner warn' },
          h(Icon, { name: 'alert', size: 13 }),
          h('span', { style: { flex: 1, minWidth: 0 } }, tx(t, 'preview.stale')),
          h('button', { className: 'xb-btn xs', onClick: doRebuild, disabled: !!actionBusy }, h(Icon, { name: 'hammer', size: 11 }), tx(t, 'preview.staleBtn')),
        ) : null,
        actionBusy === 'build' ? h('div', { className: 'xb-banner violet' },
          h('div', { className: 'xb-spinner sm' }),
          h('span', { style: { flex: 1 } }, tx(t, 'preview.building')),
        ) : null,
        quickResultBanner ? h('div', { className: 'xb-banner good' },
          h(Icon, { name: 'check', size: 13 }),
          h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, tx(t, 'preview.quickResult') + '：' + (quickResult.summary || '') + (quickResult.files && quickResult.files.length ? ' · ' + quickResult.files.join('、') : '')),
          h('button', { className: 'xb-btn xs ghost xb-iconbtn', style: { width: 22, height: 22 }, title: tx(t, 'common.close'), onClick: () => setDismissed((d) => ({ ...d, quick: true })) }, h(Icon, { name: 'x', size: 11 })),
        ) : null,
        /* ---------- 舞台 ---------- */
        h('div', { className: 'xb-stage-wrap' },
          h('div', { className: 'xb-stage', ref: stageRef },
            h('div', { className: 'xb-frame', style: frameStyle },
              iframeSrc ? h('iframe', {
                ref: iframeRef, src: iframeSrc, title: '游戏预览', allow: 'autoplay; fullscreen; gamepad', allowFullScreen: true,
                sandbox: undefined,
              }) : null,
              h('div', {
                ref: overlayRef,
                className: 'xb-overlay' + (selMode ? ' selecting' : ''),
                onPointerDown: onOverlayDown, onPointerMove: onOverlayMove, onPointerUp: onOverlayUp, onPointerCancel: onOverlayUp, onPointerLeave: onOverlayLeave,
              },
                hover && hover.rect && selMode && !drag ? h('div', { className: 'xb-hover', style: { left: (hover.rect.x * 100) + '%', top: (hover.rect.y * 100) + '%', width: (hover.rect.w * 100) + '%', height: (hover.rect.h * 100) + '%' } },
                  h('div', { className: 'xb-hover-tag', style: hover.rect.y < 0.085 ? { left: 0, top: '100%', marginTop: 4, transform: 'none' } : { left: 0, bottom: '100%', marginBottom: 4, transform: 'none' } }, hitText(hover)),
                ) : null,
                selRect && (selRect.w > 0 || selRect.h > 0) ? h('div', { className: 'xb-drag', style: { left: (selRect.x * 100) + '%', top: (selRect.y * 100) + '%', width: (selRect.w * 100) + '%', height: (selRect.h * 100) + '%' } },
                  (selRect.w > 0.08 && selRect.h > 0.08) ? h('div', { className: 'xb-drag-size' }, Math.round(selRect.w * (status.W || 1280)) + '×' + Math.round(selRect.h * (status.H || 720))) : null,
                ) : null,
              ),
              /* 加载 / 错误 / 选中提示 */
              selMode && !dialog ? h('div', { style: { position: 'absolute', left: '50%', top: 10, transform: 'translateX(-50%)', zIndex: 6, background: 'rgba(12,13,22,.9)', border: '1px solid rgba(139,118,255,.6)', color: '#ddd6ff', borderRadius: 999, padding: '4px 11px', fontSize: 11, fontWeight: 650, whiteSpace: 'nowrap', pointerEvents: 'none', maxWidth: '92%', overflow: 'hidden', textOverflow: 'ellipsis', boxShadow: '0 6px 20px rgba(0,0,0,.4)' } }, selHint) : null,
              !live && !shell.error ? h('div', { className: 'xb-stage-veil' }, h('div', { className: 'xb-spinner' }), h('div', { className: 't' }, tx(t, 'preview.emptyGame')), h('div', { className: 'd' }, project.title)) : null,
              shell.error ? h('div', { className: 'xb-stage-veil' },
                h(Icon, { name: 'alert', size: 24, style: { color: '#ffb0b0' } }),
                h('div', { className: 't' }, tx(t, 'preview.gameError')),
                h('div', { className: 'd' }, shell.error),
                h('div', { style: { display: 'flex', gap: 6, marginTop: 4 } },
                  h('button', { className: 'xb-btn sm', onClick: () => setReloadNonce((n) => n + 1) }, h(Icon, { name: 'refresh', size: 12 }), tx(t, 'preview.retry')),
                  h('button', { className: 'xb-btn sm', onClick: doRebuild, disabled: !!actionBusy }, h(Icon, { name: 'hammer', size: 12 }), tx(t, 'preview.rebuildLong')),
                ),
              ) : null,
              showStageVeil && veilText ? h('div', { className: 'xb-stage-veil' },
                h('div', { className: 'xb-spinner' }),
                h('div', { className: 't' }, veilText.title),
                h('div', { className: 'd' }, veilText.desc),
                actionBusy === 'build' ? h('div', { className: 'xb-progress', style: { width: 220, marginTop: 4 } }, h('i')) : null,
              ) : null,
            ),
          ),
          h('div', { className: 'xb-statusbar' },
            h('span', { className: 'xb-dot ' + (live ? (autoOn ? 'busy' : 'live') : 'warn') }),
            h('span', { className: 'sb-scene' }, sceneText),
            statusText ? h('span', { style: { opacity: 0.55 } }, '·') : null,
            statusText ? h('span', null, statusText) : null,
            status.paused ? h('span', { style: { opacity: 0.55 } }, '·') : null,
            status.paused ? h('span', null, '已暂停') : null,
            h('span', { className: 'sb-right' },
              autoOn ? h('span', { className: 'sb-flag auto' }, h('span', { className: 'xb-dot busy', style: { width: 5, height: 5 } }), tx(t, 'preview.status.auto')) : null,
              status.fps ? h('span', { className: 'sb-flag' }, status.fps + ' FPS') : null,
              h('span', { className: 'sb-flag' }, h('span', { className: 'xb-dot live' }), tx(t, 'preview.live')),
            ),
          ),
          /* ---------- 选区修改对话框 ---------- */
          dialog ? h('div', { className: 'xb-modal', onPointerDown: (e) => { if (e.target === e.currentTarget && !localBusy && !quickRunning) { setDialog(null); setDialogError(null); } } },
            h('div', { className: 'xb-card', role: 'dialog', 'aria-label': tx(t, 'preview.selectionTitle') },
              h('div', { className: 'xb-card-head' },
                h('div', { className: 'ttl' }, h(Icon, { name: quickRunning ? 'wand' : 'select', size: 14, style: { color: '#b9adff' } }), quickRunning ? tx(t, 'preview.quickRunning') : tx(t, 'preview.selectionTitle')),
                quickRunning ? null : h('button', { className: 'xb-btn ghost xb-iconbtn sm x', title: tx(t, 'common.close'), onClick: () => { if (!localBusy) { setDialog(null); setDialogError(null); } } }, h(Icon, { name: 'x', size: 14 })),
              ),
              quickRunning ? h('div', { className: 'xb-card-body' },
                h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9, padding: '14px 6px 6px', textAlign: 'center' } },
                  h('div', { className: 'xb-spinner' }),
                  h('div', { style: { fontSize: 13.5, fontWeight: 750 } }, tx(t, 'preview.quickRunning') + `（${quickElapsed}s）`),
                  h('div', { className: 'xb-hint', style: { maxWidth: 330 } }, tx(t, 'preview.quickRunningDesc')),
                  h('div', { className: 'xb-progress', style: { width: '82%', marginTop: 4 } }, h('i')),
                  h('div', { className: 'xb-note info', style: { marginTop: 6, textAlign: 'left' } }, h(Icon, { name: 'info', size: 13 }), h('span', null, 'Cocos 工程完整验收通常需要 40–90 秒；完成后会自动刷新预览并重新触发 AI 引导。')),
                ),
              ) : h(React.Fragment, null,
                h('div', { className: 'xb-card-body' },
                  h('div', { className: 'xb-sel-preview' },
                    h('div', { className: 'xb-sel-thumb' }, dialog.cropDataUrl ? h('img', { src: dialog.cropDataUrl, alt: '选区截图' }) : h('div', { style: { height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#778', fontSize: 11 } }, '无截图')),
                    h('div', { className: 'xb-sel-info' },
                      h('div', { className: 'xb-kv' }, h('span', { className: 'k' }, tx(t, 'preview.selectionScene')), h('span', { className: 'v' }, (dialog.status && dialog.status.sceneLabel) || '—')),
                      h('div', { className: 'xb-kv' }, h('span', { className: 'k' }, tx(t, 'preview.selectionHit')), h('span', { className: 'v' }, hitText(dialog.hit))),
                      h('div', { className: 'xb-kv' }, h('span', { className: 'k' }, tx(t, 'preview.selectionRegion')), h('span', { className: 'v' }, fmtRect(dialog.rect, dialog.pixel))),
                      h('div', { className: 'xb-kv' }, h('span', { className: 'k' }, '截图'), h('span', { className: 'v mono', title: dialog.pngPath }, '已保存 · ' + (dialog.pngPath ? dialog.pngPath.split('/').slice(-1)[0] : ''))),
                    ),
                  ),
                  h('textarea', {
                    className: 'xb-instr', value: instr, onChange: (e) => setInstr(e.target.value),
                    placeholder: tx(t, 'preview.selectionInstr'), disabled: !!localBusy,
                    onKeyDown: (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); promptSend('send'); } },
                  }),
                  h('div', { className: 'xb-chips' },
                    [['bigger', '更醒目'], ['color', '改配色'], ['copy', '改文案'], ['size', '放大'], ['simplify', '简化'], ['what', '这是什么']].map(([k, label]) => h('button', {
                      key: k, className: 'xb-chip', disabled: !!localBusy,
                      onClick: () => setInstr((v) => {
                        const phrase = tx(t, 'preview.chip.' + k + 'Text');
                        const cur = String(v || '').trim();
                        if (!cur) return phrase;
                        if (cur.includes(phrase)) return cur;
                        return cur + '；' + phrase;
                      }),
                    }, label)),
                  ),
                  h('div', { className: 'xb-note info' },
                    h(Icon, { name: 'info', size: 13 }),
                    h('span', null, '「发送给 AI 修改」会把选区截图 + 命中信息 + 你的要求发给对话里的 AI（会跑构建与验收）；「AI 直接改」由代码构建模型直接改源码并自动验收，失败自动回滚；「放入输入框」让你先改提示词再发。'),
                  ),
                  dialogError ? h('div', { className: 'xb-note ' + (dialogError.code === 'NEED_SPEC_UPDATE' || dialogError.code === 'NEED_AGENT' ? 'warn' : 'err'), style: { flexDirection: 'column', alignItems: 'stretch', gap: 5 } },
                    h('div', { style: { display: 'flex', gap: 6, alignItems: 'flex-start' } }, h(Icon, { name: 'alert', size: 13, style: { marginTop: 2 } }), h('div', { style: { fontWeight: 750 } }, dialogError.title || tx(t, 'preview.quickFail'))),
                    dialogError.message ? h('div', { style: { fontSize: 11.5, lineHeight: 1.55, wordBreak: 'break-word' } }, dialogError.message) : null,
                    dialogError.hint ? h('div', { style: { fontSize: 11.5, lineHeight: 1.55, opacity: 0.9 } }, dialogError.hint) : null,
                    dialogError.detail ? h('div', { style: { fontSize: 11.5, lineHeight: 1.55, opacity: 0.9 } }, '↩ ' + dialogError.detail) : null,
                    dialogError.canUseAgent ? h('div', null, h('button', { className: 'xb-btn xs violet', disabled: !!localBusy, onClick: () => promptSend('send') }, h(Icon, { name: 'send', size: 11 }), tx(t, 'preview.quickUseAgent'))) : null,
                  ) : null,
                ),
                h('div', { className: 'xb-card-foot' },
                  h('button', { className: 'xb-btn sm ghost', disabled: !!localBusy, title: '重新框选', onClick: () => { setDialog(null); setDialogError(null); setSelMode(true); } }, h(Icon, { name: 'select', size: 12 }), tx(t, 'preview.selectionReselect')),
                  h('button', { className: 'xb-btn sm ghost', disabled: !!localBusy, title: tx(t, 'preview.selectionCopy'), onClick: promptCopy }, h(Icon, { name: 'copy', size: 12 }), tx(t, 'preview.selectionCopy')),
                  h('div', { className: 'spacer' }),
                  h('button', { className: 'xb-btn sm', disabled: !!localBusy || !!actionBusy, title: tx(t, 'preview.selectionDraft'), onClick: () => promptSend('draft') }, h(Icon, { name: 'arrowRight', size: 12 }), localBusy === 'draft' ? '放入中…' : tx(t, 'preview.selectionDraft')),
                  h('button', { className: 'xb-btn sm', disabled: !!localBusy || !!actionBusy, title: tx(t, 'preview.selectionQuickHint'), onClick: runQuickEdit }, h(Icon, { name: 'wand', size: 12 }), tx(t, 'preview.selectionQuick')),
                  h('button', { className: 'xb-btn sm primary', style: { marginLeft: 'auto' }, disabled: !!localBusy || !!actionBusy, title: tx(t, 'preview.selectionSendHint'), onClick: () => promptSend('send') }, h(Icon, { name: localBusy === 'send' ? 'loader' : 'send', size: 12, spin: localBusy === 'send' }), localBusy === 'send' ? '发送中…' : tx(t, 'preview.selectionSend')),
                ),
              ),
            ),
          ) : null,
          /* ---------- 视频对话框 ---------- */
          videoOpen ? h('div', { className: 'xb-modal', onPointerDown: (e) => { if (e.target === e.currentTarget) setVideoOpen(false); } },
            h('div', { className: 'xb-card wide', role: 'dialog', 'aria-label': tx(t, 'preview.video.title') },
              h('div', { className: 'xb-card-head' },
                h('div', { className: 'ttl' }, h(Icon, { name: 'film', size: 14, style: { color: '#b9adff' } }), tx(t, 'preview.video.title'), latestVideo ? h('span', { className: 'xb-tag gray' }, `L${latestVideo.level} · ${latestVideo.seconds || '?'}s`) : null),
                h('button', { className: 'xb-btn ghost xb-iconbtn sm x', title: tx(t, 'common.close'), onClick: () => setVideoOpen(false) }, h(Icon, { name: 'x', size: 14 })),
              ),
              h('div', { className: 'xb-card-body' },
                !latestVideo ? h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 8px', textAlign: 'center' } },
                  h('div', { className: 'ico', style: { width: 40, height: 40, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'color-mix(in srgb,#7b61ff 14%,transparent)', color: '#b9adff' } }, h(Icon, { name: 'video', size: 20 })),
                  h('div', { style: { fontWeight: 750, fontSize: 13.5 } }, tx(t, 'preview.video.none')),
                  h('div', { className: 'xb-hint', style: { maxWidth: 330 } }, tx(t, 'preview.video.noneDesc')),
                  h('button', { className: 'xb-btn sm violet', disabled: !!actionBusy, onClick: () => doRecord(8, true) }, h(Icon, { name: 'video', size: 12 }), tx(t, 'preview.video.recordNow')),
                ) : h(React.Fragment, null,
                  h('video', { className: 'xb-video', src: latestVideo.files && latestVideo.files.mp4 ? videoBase + latestVideo.files.mp4 : (latestVideo.files && latestVideo.files.webm ? videoBase + latestVideo.files.webm : ''), poster: latestVideo.files && latestVideo.files.poster ? videoBase + latestVideo.files.poster : undefined, controls: true, autoPlay: true, loop: true, muted: true, playsInline: true }),
                  h('div', { className: 'xb-video-links' },
                    latestVideo.files && latestVideo.files.mp4 ? h('a', { href: videoBase + latestVideo.files.mp4, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'external', size: 11 }), tx(t, 'preview.video.openMp4')) : null,
                    latestVideo.files && latestVideo.files.gif ? h('a', { href: videoBase + latestVideo.files.gif, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'image', size: 11 }), tx(t, 'preview.video.openGif')) : null,
                    latestVideo.files && latestVideo.files.storyboard ? h('a', { href: videoBase + latestVideo.files.storyboard, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'film', size: 11 }), tx(t, 'preview.video.storyboard')) : null,
                    latestVideo.createdAt ? h('span', { className: 'xb-hint', style: { alignSelf: 'center', marginLeft: 2 } }, timeAgo(latestVideo.createdAt) + ' · ' + clockOf(latestVideo.createdAt)) : null,
                  ),
                  latestVideo.review ? h('div', { className: 'xb-review-box' },
                    h('div', { className: 'rb-head' },
                      h(Icon, { name: 'sparkles', size: 13, style: { color: '#b9adff' } }),
                      tx(t, 'preview.video.reviewTitle'),
                      latestVideo.review.score != null ? h('span', { className: 'xb-score' }, String(latestVideo.review.score)) : null,
                      h('span', { className: 'xb-tag ' + (latestVideo.review.verdict === 'keep' ? 'green' : latestVideo.review.verdict === 'rework' ? 'red' : 'amber') }, tx(t, 'preview.video.verdict.' + (latestVideo.review.verdict || 'polish'))),
                      h('span', { className: 'xb-hint', style: { marginLeft: 'auto', fontSize: 10.5 } }, latestVideo.review.source === 'heuristic' ? tx(t, 'preview.video.reviewSource.heuristic') : (latestVideo.review.model ? modelShort(latestVideo.review.model) : '')),
                    ),
                    latestVideo.review.summary ? h('div', { style: { fontSize: 12, lineHeight: 1.6 } }, latestVideo.review.summary) : null,
                    Array.isArray(latestVideo.review.issues) && latestVideo.review.issues.length ? h('div', null,
                      h('div', { className: 'xb-hint', style: { fontWeight: 750, marginBottom: 3 } }, tx(t, 'preview.video.issues')),
                      h('ul', { className: 'xb-list' }, latestVideo.review.issues.slice(0, 6).map((it, i) => h('li', { key: i },
                        h('span', { className: 'b ' + (it.severity === 'high' ? 'red' : it.severity === 'medium' ? 'amber' : '') }),
                        h('span', null, h('b', null, it.area ? it.area + '：' : ''), it.issue || '', it.suggestion ? h('span', { className: 'ev' }, ' → ' + it.suggestion) : null),
                      ))),
                    ) : null,
                    Array.isArray(latestVideo.review.suggestions) && latestVideo.review.suggestions.length ? h('div', null,
                      h('div', { className: 'xb-hint', style: { fontWeight: 750, marginBottom: 3 } }, tx(t, 'preview.video.suggestions')),
                      h('ul', { className: 'xb-list' }, latestVideo.review.suggestions.slice(0, 5).map((s, i) => h('li', { key: i }, h('span', { className: 'b violet' }), h('span', null, h('b', null, s.title || ''), s.detail ? h('span', { className: 'ev' }, ' — ' + s.detail) : null)))),
                    ) : null,
                    latestVideo.review.strengths && latestVideo.review.strengths.length ? h('div', null,
                      h('div', { className: 'xb-hint', style: { fontWeight: 750, marginBottom: 3 } }, tx(t, 'preview.video.strengths')),
                      h('ul', { className: 'xb-list' }, latestVideo.review.strengths.slice(0, 4).map((s, i) => h('li', { key: i }, h('span', { className: 'b green' }), h('span', null, s)))),
                    ) : null,
                  ) : h('div', { className: 'xb-note info', style: { justifyContent: 'space-between', alignItems: 'center', gap: 8 } },
                    h('span', { style: { display: 'flex', gap: 6, alignItems: 'center' } }, h(Icon, { name: 'sparkles', size: 13 }), videoLoading ? tx(t, 'preview.video.reviewing') + '（多模态看画面+验收数据，约 20–40 秒）' : tx(t, 'preview.video.noReview')),
                    h('button', { className: 'xb-btn xs violet', disabled: videoLoading || !!actionBusy, onClick: () => doVideoReview(latestVideo.id) }, h(Icon, { name: videoLoading ? 'loader' : 'sparkles', size: 11, spin: videoLoading }), videoLoading ? tx(t, 'preview.video.reviewing') : tx(t, 'preview.video.aiReview')),
                  ),
                ),
              ),
              h('div', { className: 'xb-card-foot' },
                h('button', { className: 'xb-btn sm', disabled: !!actionBusy, onClick: () => doRecord(8, recWithReview) }, h(Icon, { name: 'video', size: 12 }), tx(t, 'preview.video.recordNow')),
                latestVideo && latestVideo.files && latestVideo.files.storyboard ? h('button', { className: 'xb-btn sm ghost', disabled: videoLoading || !!actionBusy, onClick: () => doVideoReview(latestVideo.id) }, h(Icon, { name: 'sparkles', size: 12 }), videoLoading ? tx(t, 'preview.video.reviewing') : tx(t, 'preview.video.aiReview')) : null,
                h('div', { className: 'spacer' }),
                h('button', { className: 'xb-btn sm ghost', onClick: () => setVideoOpen(false) }, tx(t, 'common.close')),
              ),
            ),
          ) : null,
          /* ---------- Toast ---------- */
          toast ? h('div', { className: 'xb-toast ' + (toast.kind || 'ok') }, h(Icon, { name: toast.kind === 'err' ? 'alert' : (toast.kind === 'violet' ? 'sparkles' : 'check'), size: 13 }), h('span', null, toast.text)) : null,
        ),
      );
    }

    /* ============================== AI 引导面板 ============================== */
    function catTone(cat) {
      const c = String(cat || '');
      if (cat === '关卡' || cat === '玩法') return 'violet';
      if (cat === '美术' || cat === '交互' || cat === '引导') return 'amber';
      if (cat === '发布') return 'green';
      if (cat === '系统') return 'blue';
      return 'gray';
    }
    function roleInitial(name) { return String(name || '?').trim().slice(0, 1) || '?'; }

    function GuideBody(props) {
      const { sessionId, t, ctx, openPreview } = props;
      const studio = useStudio(ctx, sessionId);
      const { base, state, review, reviews, phase, error, actionBusy, refresh, runReview, selectProject, call } = studio;
      const project = state ? state.project : null;
      const [focus, setFocus] = useState('');
      const [toast, setToast] = useState(null);
      const [localBusy, setLocalBusy] = useState(null);
      const [sentOpts, setSentOpts] = useState({});
      const [expandedOpts, setExpandedOpts] = useState({});
      const [justUpdated, setJustUpdated] = useState(false);
      const [autoBusy, setAutoBusy] = useState(false);
      const [autoOpt, setAutoOpt] = useState(true);
      const toastTimer = useRef(null);
      const prevReviewIdRef = useRef('');
      const mountedReviewRef = useRef(false);
      const aliveRef = useRef(true);
      const focusRef = useRef(null);

      useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; if (toastTimer.current) clearTimeout(toastTimer.current); }; }, []);
      const showToast = useCallback((text, kind = 'ok') => {
        if (!aliveRef.current) return;
        setToast({ text, kind });
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => { if (aliveRef.current) setToast(null); }, 4000);
      }, []);
      useEffect(() => {
        if (state && typeof state.autoReview === 'boolean') setAutoOpt(state.autoReview);
      }, [state && state.autoReview]);
      const reviewId = review ? review.id : '';
      useEffect(() => {
        if (!reviewId) return;
        try { localStorage.setItem(LS.seenReview(sessionId), reviewId); } catch (e) { /* ignore */ }
        setSentOpts({}); setExpandedOpts({}); setLocalBusy(null);
        if (mountedReviewRef.current && prevReviewIdRef.current && prevReviewIdRef.current !== reviewId) {
          setJustUpdated(true);
          setTimeout(() => { if (aliveRef.current) setJustUpdated(false); }, 4200);
        }
        prevReviewIdRef.current = reviewId;
        mountedReviewRef.current = true;
      }, [reviewId, sessionId]);

      const running = actionBusy === 'review' || !!(state && state.reviewRunning);
      const runAnalyze = useCallback(async () => {
        if (!project || actionBusy) return;
        try {
          const r = await runReview(String(focus || '').trim());
          if (r) showToast('评审完成：' + (r.headline || ''), 'violet');
          else showToast(error || '评审失败', 'err');
        } catch (e) { showToast((e && e.message) || '评审失败', 'err'); }
      }, [project, actionBusy, runReview, focus, showToast, error]);

      const toggleAuto = useCallback(async (next) => {
        if (!project || autoBusy) return;
        setAutoBusy(true);
        try {
          await call('/api/settings', { sessionId: String(sessionId), projectId: project.id, autoReview: !!next }, { timeout: 15000 });
          setAutoOpt(!!next);
          await refresh();
          showToast(next ? '已开启自动评审' : '已关闭自动评审', 'ok');
        } catch (e) { showToast((e && e.message) || '设置失败', 'err'); }
        finally { if (aliveRef.current) setAutoBusy(false); }
      }, [project, autoBusy, call, sessionId, refresh, showToast]);

      const applyOption = useCallback(async (opt, mode) => {
        if (!project || !review || localBusy) return;
        const busyKey = 'opt:' + opt.id + ':' + mode;
        setLocalBusy(busyKey);
        const body = { sessionId: String(sessionId), projectId: project.id, kind: 'option', optionId: opt.id, reviewId: review.id };
        try {
          if (mode === 'send') {
            try {
              const r = await call('/api/prompt', { ...body, mode: 'send' }, { timeout: 30000 });
              if (aliveRef.current) setSentOpts((prev) => ({ ...prev, [opt.id]: r.queued ? 'queued' : 'sent' }));
              showToast(r.queued ? tx(t, 'guide.appliedQueued') : tx(t, 'guide.applied'), 'violet');
            } catch (e) {
              if (e && e.code === 'E_NO_AGENT') {
                const p = await call('/api/prompt', { ...body, mode: 'prompt' }, { timeout: 15000 });
                const ok = insertDraft(ctx, sessionId, p.prompt);
                if (!ok) await copyText(p.prompt);
                if (aliveRef.current) setSentOpts((prev) => ({ ...prev, [opt.id]: 'draft' }));
                showToast(ok ? tx(t, 'guide.noAgentFallback') : tx(t, 'common.copied'), 'ok');
              } else throw e;
            }
          } else if (mode === 'draft') {
            const p = await call('/api/prompt', { ...body, mode: 'prompt' }, { timeout: 15000 });
            const ok = insertDraft(ctx, sessionId, p.prompt);
            if (!ok) await copyText(p.prompt);
            if (aliveRef.current) setSentOpts((prev) => ({ ...prev, [opt.id]: 'draft' }));
            showToast(ok ? tx(t, 'guide.draftDone') : tx(t, 'common.copied'), 'ok');
          } else if (mode === 'copy') {
            const p = await call('/api/prompt', { ...body, mode: 'prompt' }, { timeout: 15000 });
            const ok = await copyText(p.prompt);
            showToast(ok ? tx(t, 'guide.copiedPlan') : tx(t, 'guide.copyPlan'), ok ? 'ok' : 'err');
          }
        } catch (e) { showToast((e && e.message) || tx(t, 'guide.sendFail'), 'err'); }
        finally { if (aliveRef.current) setLocalBusy(null); }
      }, [project, review, localBusy, sessionId, call, ctx, showToast, t]);

      const toggleExpand = (id) => setExpandedOpts((prev) => ({ ...prev, [id]: !(prev[id] !== undefined ? prev[id] : !!(review && (review.options || []).find((o) => o.id === id) || {}).recommended) }));

      /* ---------- 空/加载 ---------- */
      if (phase === 'loading' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          h('div', { className: 'xb-head' }, h('div', { className: 'xb-row' }, h('div', { className: 'xb-skel h16', style: { width: '40%' } }), h('div', { className: 'xb-grow' }), h('div', { className: 'xb-skel', style: { width: 64 } }))),
          h('div', { className: 'xb-guide-body' },
            h('div', { className: 'xb-skel h28' }), h('div', { className: 'xb-skel h28', style: { marginTop: 8 } }), h('div', { className: 'xb-skel h28' }),
          ),
        );
      }
      if (phase === 'error' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'ico' }, h(Icon, { name: 'alert', size: 22 })),
            h('div', { className: 't' }, '引导服务暂时连不上'),
            h('div', { className: 'd' }, error || '请确认小宝游戏引擎插件已启用，或刷新页面重试。'),
            h('button', { className: 'xb-btn primary', onClick: () => refresh() }, h(Icon, { name: 'refresh', size: 13 }), '重试'),
          ));
      }
      if (state && !project) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'ico' }, h(Icon, { name: 'sparkles', size: 23 })),
            h('div', { className: 't' }, tx(t, 'preview.noProject.title')),
            h('div', { className: 'd' }, '先在工作区里创建一个游戏工程；有了工程后，AI 导师团会从关卡、系统、玩家、美术、QA 五个视角评审并给出下一步方案。'),
            h('button', { className: 'xb-btn violet', style: { marginTop: 6, height: 32 }, onClick: () => { const text = tx(t, 'preview.noProject.draft'); if (!insertDraft(ctx, sessionId, text)) copyText(text); showToast(tx(t, 'preview.draftDone'), 'ok'); } }, h(Icon, { name: 'sparkles', size: 14 }), tx(t, 'preview.noProject.cta')),
          ));
      }
      const src = sourceInfo(review, t);
      const trig = review ? triggerInfo(review.trigger, t) : null;
      const rolesList = review ? ((review.roles && review.roles.length) ? review.roles.map((r) => ({ id: r.id, name: r.name, ok: r.ok, verdict: r.verdict, topFinding: r.topFinding, error: r.error })) : (review.roleSummaries || []).map((r, i) => ({ id: 'r' + i, name: r.role, ok: true, verdict: r.verdict, topFinding: '' }))) : [];
      const okRoles = rolesList.filter((r) => r.ok).length;
      const options = review ? (review.options || []) : [];
      const roleNames = ['关卡与玩法', '系统与数值', '玩家体验', '美术与 UI', 'QA 与风险'];

      return h('div', { className: 'xb-root' }, h(StyleTag),
        /* ---------- 头部 ---------- */
        h('div', { className: 'xb-head' },
          h('div', { className: 'xb-row' },
            h('div', { className: 'xb-project' },
              h('select', { className: 'xb-select', value: project.id, title: project.dir, onChange: (e) => selectProject(e.target.value), disabled: running },
                (state.projects || []).map((p) => h('option', { key: p.id, value: p.id }, `${p.title} · ${p.engine === 'cocos' ? 'Cocos' : 'HTML'}`))),
              h('span', { className: 'xb-tag ' + (project.engine === 'cocos' ? 'violet' : 'blue') }, project.engine === 'cocos' ? 'Cocos' : 'HTML'),
              project.levels ? h('span', { className: 'xb-tag gray' }, project.levels + ' 关') : null,
            ),
            h('label', { className: 'xb-row', style: { gap: 5, cursor: 'pointer', flex: 'none' }, title: tx(t, 'guide.autoReviewHint') },
              h('span', { className: 'xb-hint', style: { fontSize: 11 } }, tx(t, 'guide.autoReview')),
              h('button', {
                type: 'button', role: 'switch', 'aria-checked': autoOpt,
                onClick: () => toggleAuto(!autoOpt), disabled: autoBusy,
                style: { width: 30, height: 17, borderRadius: 99, border: '1px solid ' + (autoOpt ? 'transparent' : 'var(--dsw-alias-border-l2,rgba(255,255,255,.18))'), background: autoOpt ? 'linear-gradient(135deg,#7b61ff,#4f8dff)' : 'var(--dsw-alias-bg-layer-2,#2a2d38)', position: 'relative', cursor: 'pointer', padding: 0, flex: 'none', transition: 'background .15s' },
              }, h('span', { style: { position: 'absolute', top: 1.5, left: autoOpt ? 14.5 : 1.5, width: 12, height: 12, borderRadius: '50%', background: autoOpt ? '#fff' : '#9aa3b5', transition: 'left .15s' } })),
            ),
          ),
          h('div', { className: 'xb-row' },
            h('input', {
              ref: focusRef, className: 'xb-instr', type: 'text', value: focus, placeholder: tx(t, 'guide.focusPh'),
              onChange: (e) => setFocus(e.target.value), disabled: running,
              style: { minHeight: 0, height: 30, flex: 1, padding: '0 9px', borderRadius: 8, fontSize: 12 },
              onKeyDown: (e) => { if (e.key === 'Enter' && !running) { e.preventDefault(); runAnalyze(); } },
            }),
            h('button', { className: 'xb-btn sm violet', onClick: runAnalyze, disabled: running || !!localBusy || !project, title: tx(t, 'guide.analyze') },
              h(Icon, { name: running ? 'loader' : 'sparkles', size: 13, spin: running }), running ? tx(t, 'guide.analyzing') : tx(t, 'guide.analyze')),
          ),
          review ? h('div', { className: 'xb-meta-row' },
            h('span', { className: 'xb-tag ' + (src.tone === 'gray' ? 'gray' : src.tone) }, tx(t, src.key)),
            h('span', { className: 'xb-dot ' + (trig && trig.auto ? 'live' : '') }),
            h('span', null, tx(t, 'guide.trigger') + '：' + (trig ? trig.text : '—')),
            h('span', { className: 'sep' }, '·'),
            h('span', { title: review.createdAt }, clockOf(review.createdAt) + ' · ' + timeAgo(review.createdAt)),
            review.model ? h(React.Fragment, null, h('span', { className: 'sep' }, '·'), h('span', { title: review.model }, modelShort(review.model))) : null,
            rolesList.length ? h(React.Fragment, null, h('span', { className: 'sep' }, '·'), h('span', null, tx(t, 'guide.rolesOk', { n: okRoles }))) : null,
            reviews.length > 1 ? h(React.Fragment, null, h('span', { className: 'sep' }, '·'), h('span', null, tx(t, 'guide.reviewCount', { n: reviews.length }))) : null,
            justUpdated ? h('span', { className: 'xb-tag green', style: { marginLeft: 'auto' } }, tx(t, 'guide.justUpdated')) : null,
          ) : null,
        ),
        /* ---------- 内容 ---------- */
        h('div', { className: 'xb-guide-body' },
          !review && running ? h(React.Fragment, null,
            h('div', { className: 'xb-hero', style: { alignItems: 'flex-start' } },
              h('div', { className: 'eyebrow' }, h(Icon, { name: 'sparkles', size: 12 }), 'AI DIRECTOR · 多智能体评审'),
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 } }, h('div', { className: 'xb-spinner sm' }), h('div', { className: 'hl', style: { fontSize: 15 } }, tx(t, 'guide.running.title'))),
              h('div', { className: 'as' }, tx(t, 'guide.running.desc')),
            ),
            h('div', { className: 'xb-role-chips' }, roleNames.map((n, i) => h('span', { key: n, className: 'xb-role-chip idle', style: { animationDelay: (i * 0.12) + 's' } }, h('span', { className: 'rd' }), n))),
            h('div', { className: 'xb-skel h28', style: { marginTop: 2 } }), h('div', { className: 'xb-skel h28' }), h('div', { className: 'xb-skel h28' }),
            h('div', { className: 'xb-skel w80' }), h('div', { className: 'xb-skel w60' }), h('div', { className: 'xb-skel h28' }), h('div', { className: 'xb-skel h28' }),
          ) : null,
          !review && !running ? h('div', { className: 'xb-empty', style: { flex: 'none', borderRadius: 14, border: '1px dashed var(--dsw-alias-border-l2,rgba(255,255,255,.16))', padding: '26px 20px' } },
            h('div', { className: 'ico' }, h(Icon, { name: 'sparkles', size: 23 })),
            h('div', { className: 't' }, tx(t, 'guide.empty.title')),
            h('div', { className: 'd' }, tx(t, 'guide.empty.desc')),
            error ? h('div', { className: 'xb-note err', style: { maxWidth: 360 } }, h(Icon, { name: 'alert', size: 13 }), h('span', null, error)) : null,
            h('button', { className: 'xb-btn violet', style: { marginTop: 6, height: 32 }, disabled: running, onClick: runAnalyze }, h(Icon, { name: running ? 'loader' : 'sparkles', size: 14, spin: running }), tx(t, 'guide.empty.cta')),
          ) : null,
          review ? h(React.Fragment, null,
            running ? h('div', { className: 'xb-banner violet', style: { margin: '0 -12px', borderRadius: 0 } }, h('div', { className: 'xb-spinner sm' }), h('span', null, tx(t, 'guide.running.again'))) : null,
            review.source && (review.source === 'heuristic-fallback' || review.source === 'heuristic') ? h('div', { className: 'xb-note warn' }, h(Icon, { name: 'info', size: 13 }), h('span', null, tx(t, 'guide.llmOff'))) : null,
            /* 现状判断 */
            h('div', { className: 'xb-hero' },
              h('div', { className: 'eyebrow' }, h(Icon, { name: 'sparkles', size: 12 }), 'AI 开发引导 · 现状判断'),
              h('div', { className: 'hl' }, review.headline || '—'),
              review.assessment ? h('div', { className: 'as' }, review.assessment) : null,
            ),
            /* 亮点 */
            Array.isArray(review.strengths) && review.strengths.length ? h('div', { className: 'xb-probs' },
              h('div', { className: 'xb-section-title', style: { margin: '0 0 2px' } }, h(Icon, { name: 'check', size: 11 }), tx(t, 'guide.strengths'), h('span', { className: 'line' })),
              h('ul', { className: 'xb-list' }, review.strengths.slice(0, 6).map((s, i) => h('li', { key: i }, h('span', { className: 'b green' }), h('span', null, s)))),
            ) : null,
            /* 问题 */
            Array.isArray(review.problems) && review.problems.length ? h('div', { className: 'xb-probs' },
              h('div', { className: 'xb-section-title', style: { margin: '0 0 2px' } }, h(Icon, { name: 'alert', size: 11 }), tx(t, 'guide.problems'), h('span', { className: 'line' })),
              review.problems.slice(0, 7).map((p, i) => h('div', { key: i, className: 'xb-prob ' + (p.severity || 'medium') },
                h('span', { className: 'dot' }),
                h('span', { className: 'pt' }, p.problem, p.evidence ? h('span', { className: 'pe' }, p.evidence) : null),
              )),
            ) : null,
            /* 分歧 */
            Array.isArray(review.disagreements) && review.disagreements.length ? h('div', null,
              h('div', { className: 'xb-section-title' }, h(Icon, { name: 'users', size: 11 }), tx(t, 'guide.disagreements'), h('span', { className: 'line' })),
              review.disagreements.slice(0, 3).map((d, i) => h('div', { key: i, className: 'xb-disagree', style: { marginTop: 6 } },
                h('div', { className: 'dt' }, d.topic || '取舍'),
                (d.views || []).map((v, j) => h('div', { key: j, className: 'dv' }, h('b', null, v.role + '：'), v.stance)),
              )),
            ) : null,
            /* 下一步方案 */
            h('div', { className: 'xb-section-title' }, h(Icon, { name: 'arrowRight', size: 11 }), tx(t, 'guide.options'), ' · ' + options.length, h('span', { className: 'line' })),
            h('div', { className: 'xb-hint', style: { marginTop: -3 } }, tx(t, 'guide.optionsDesc')),
            options.map((o, i) => {
              const expanded = expandedOpts[o.id] !== undefined ? expandedOpts[o.id] : !!o.recommended;
              const sent = sentOpts[o.id];
              const busySend = localBusy === 'opt:' + o.id + ':send';
              const busyDraft = localBusy === 'opt:' + o.id + ':draft';
              return h('div', { key: o.id, className: 'xb-opt' + (o.recommended ? ' rec' : '') + (sent ? ' sent' : ''), style: { animationDelay: Math.min(i * 45, 200) + 'ms' } },
                h('div', { className: 'xb-opt-top' },
                  h('div', { className: 'xb-rank' }, String(o.rank || i + 1)),
                  h('div', { className: 'xb-opt-title' },
                    h('div', { className: 't' }, o.title, o.recommended ? h('span', { className: 'xb-tag violet', style: { marginLeft: 6, verticalAlign: '2px' } }, '★ ' + tx(t, 'guide.recommended')) : null),
                    o.oneLiner ? h('div', { className: 'ol' }, o.oneLiner) : null,
                  ),
                ),
                h('div', { className: 'xb-opt-tags' },
                  h('span', { className: 'xb-tag ' + catTone(o.category) }, o.category || '玩法'),
                  h('span', { className: 'xb-tag gray', title: tx(t, 'guide.effort') }, tx(t, 'guide.effort') + ' ' + tx(t, 'guide.effort.' + (o.effort || 'M'))),
                  h('span', { className: 'xb-tag ' + (o.impact === 'high' ? 'amber' : 'gray') }, tx(t, 'guide.impact.' + (o.impact || 'medium'))),
                  o.files && o.files.length ? h('span', { className: 'xb-tag gray' }, o.files.length + ' 个文件') : null,
                ),
                o.whyNow ? h('div', { className: 'xb-opt-why' }, h('b', { style: { color: 'var(--dsw-alias-label-primary,#e9ebf2)' } }, tx(t, 'guide.why') + '：'), o.whyNow) : null,
                expanded ? h('div', { className: 'xb-opt-detail' },
                  o.evidence && o.evidence.length ? h('div', null,
                    h('div', { className: 'dl' }, tx(t, 'guide.evidence')),
                    h('ul', { className: 'xb-list' }, o.evidence.map((e, k) => h('li', { key: k }, h('span', { className: 'b' }), h('span', null, e)))),
                  ) : null,
                  o.plan && o.plan.length ? h('div', null,
                    h('div', { className: 'dl' }, tx(t, 'guide.plan')),
                    h('ol', null, o.plan.map((p, k) => h('li', { key: k }, p))),
                  ) : null,
                  o.files && o.files.length ? h('div', null,
                    h('div', { className: 'dl' }, tx(t, 'guide.files')),
                    h('div', { className: 'filechips' }, o.files.map((f, k) => h('span', { key: k, className: 'filechip' }, f))),
                  ) : null,
                  o.risk ? h('div', { className: 'risk' }, h('b', null, tx(t, 'guide.risk') + '：'), o.risk) : null,
                ) : (o.evidence && o.evidence.length ? h('div', { className: 'xb-opt-why', style: { fontSize: 11.3 } }, h('b', null, tx(t, 'guide.evidence') + '：'), o.evidence.slice(0, 2).join('；') + (o.evidence.length > 2 ? '…' : '')) : null),
                h('div', { className: 'xb-opt-actions' },
                  sent ? h('button', { className: 'xb-btn sm', disabled: true, style: { borderColor: 'color-mix(in srgb,#22c55e 45%,transparent)', color: '#8ee7ad' } }, h(Icon, { name: 'check', size: 12 }), sent === 'queued' ? tx(t, 'guide.appliedQueued') : sent === 'draft' ? tx(t, 'guide.draft') + ' ✓' : tx(t, 'guide.applied')) :
                    h('button', { className: 'xb-btn sm primary', disabled: !!localBusy || running, onClick: () => applyOption(o, 'send'), title: tx(t, 'guide.apply') }, h(Icon, { name: busySend ? 'loader' : 'sparkles', size: 12, spin: busySend }), busySend ? tx(t, 'guide.applying') : tx(t, 'guide.apply')),
                  h('button', { className: 'xb-btn sm', disabled: !!localBusy || running, onClick: () => applyOption(o, 'draft'), title: tx(t, 'guide.draft') }, h(Icon, { name: 'arrowRight', size: 12 }), busyDraft ? '…' : tx(t, 'guide.draft')),
                  h('button', { className: 'xb-btn sm ghost', disabled: !!localBusy || running, onClick: () => applyOption(o, 'copy'), title: tx(t, 'guide.copyPlan') }, h(Icon, { name: 'copy', size: 12 }), tx(t, 'guide.copyPlan')),
                  h('div', { className: 'spacer' }),
                  h('button', { className: 'linkbtn', onClick: () => toggleExpand(o.id) }, expanded ? tx(t, 'guide.hideDetails') : tx(t, 'guide.details')),
                ),
              );
            }),
            /* 需要拍板 */
            review.nextQuestion ? h('div', { className: 'xb-next' },
              h('div', { className: 'nt' }, h(Icon, { name: 'info', size: 11 }), tx(t, 'guide.nextQuestion')),
              h('div', { className: 'nq' }, review.nextQuestion),
            ) : null,
            /* 角色意见 */
            rolesList.length ? h('details', { className: 'xb-roles' },
              h('summary', null,
                h(Icon, { name: 'users', size: 13, style: { color: '#b9adff' } }),
                h('span', null, tx(t, 'guide.roleOpinions')),
                h('span', { className: 'xb-tag ' + (okRoles === rolesList.length ? 'green' : 'amber'), style: { height: 17, fontSize: 10 } }, tx(t, 'guide.rolesOk', { n: okRoles })),
                h('span', { className: 'spacer' }),
                h('span', { className: 'caret' }, h(Icon, { name: 'chevronDown', size: 14 })),
              ),
              h('div', { className: 'rlist' },
                rolesList.map((r, i) => h('div', { key: r.id || i, className: 'xb-role-item' + (r.ok ? '' : ' fail') },
                  h('div', { className: 'av' }, roleInitial(r.name)),
                  h('div', { className: 'rv' },
                    h('div', { className: 'rn' }, r.name, r.ok ? null : h('span', { className: 'xb-tag amber', style: { height: 16, fontSize: 9.5 } }, '未完成')),
                    h('div', { className: 'rt' }, r.verdict || (r.error ? '未完成：' + r.error : '—'), r.topFinding && r.topFinding !== r.verdict ? h('span', { style: { display: 'block', opacity: 0.8, marginTop: 2 } }, '重点：' + r.topFinding) : null),
                  ),
                )),
              ),
            ) : null,
            h('div', { className: 'xb-footnote' }, tx(t, 'guide.footer')),
          ) : null,
        ),
        toast ? h('div', { className: 'xb-toast ' + (toast.kind || 'ok') }, h(Icon, { name: toast.kind === 'err' ? 'alert' : (toast.kind === 'violet' ? 'sparkles' : 'check'), size: 13 }), h('span', null, toast.text)) : null,
      );
    }

    /* ============================== 会话顶栏「游戏」入口 ============================== */
    function HeaderGameButton(props) {
      const { sessionId, t, openWorkbench } = props;
      const info = useHeaderProbe(props.ctx, sessionId);
      const openedRef = useRef(false);
      useEffect(() => {
        if (openedRef.current || !info.ready) return;
        let done = autoOpened.has(sessionId);
        if (!done) { try { done = localStorage.getItem(LS.autoOpened(sessionId)) === '1'; } catch (e) { /* ignore */ } }
        if (done) { openedRef.current = true; return; }
        if (info.hasProject) {
          openedRef.current = true;
          autoOpened.add(sessionId);
          try { localStorage.setItem(LS.autoOpened(sessionId), '1'); } catch (e) { /* ignore */ }
          const timer = setTimeout(() => { try { openWorkbench({ auto: true }); } catch (e) { /* ignore */ } }, 450);
          return () => clearTimeout(timer);
        }
      }, [info.ready, info.hasProject, sessionId, openWorkbench]);
      return h('button', {
        type: 'button', className: 'xb-header-util', id: 'xb-game-workbench-btn',
        title: tx(t, 'header.title') + (info.hasProject ? ' · ' + info.title : ''),
        'aria-label': tx(t, 'header.title'),
        onClick: () => openWorkbench({}),
      },
        h(Icon, { name: 'gamepad', size: 15 }),
        h('span', null, tx(t, 'header.btn')),
        info.hasProject ? h('span', { className: 'hd' }) : null,
      );
    }

    /* ============================== 插件入口 ============================== */
    return {
      inject: ['slots', 'locale', 'sidebarRight', 'sidebarRightTabs', 'sessions', 'conversation', 'remote'],
      apply(ctx) {
        const bind = () => { try { return ctx.locale.bind(NS); } catch (e) { return null; } };
        try { ctx.effect(() => ctx.locale.register(NS, { zh: DICT.zh, en: DICT.en }), 'xb-studio: locale'); } catch (e) { try { console.warn('[xb-studio] locale register failed', e); } catch (e2) {} }

        const openPreview = (sessionId) => { try { ctx.sidebarRight.openTab(KIND_PREVIEW, { params: { sessionId } }); } catch (e) { /* ignore */ } };
        const openGuide = (sessionId) => { try { ctx.sidebarRight.openTab(KIND_GUIDE, { params: { sessionId }, preferNewPane: true }); } catch (e) { openPreview(sessionId); } };
        const openWorkbench = (sessionId, opts) => {
          let expanded = false;
          try { expanded = !!(ctx.sidebarRight.isExpanded && ctx.sidebarRight.isExpanded()); } catch (e) { /* ignore */ }
          const attempt = (n) => {
            let ok = false;
            try { ctx.sidebarRight.openTab(KIND_PREVIEW, { params: { sessionId } }); ok = true; } catch (e) { ok = false; }
            if (!ok) { if (n < 8) setTimeout(() => attempt(n + 1), 380); return; }
            // 右侧栏已展开（可能是恢复的布局）时只把预览带到前面；关闭状态才同时打开引导并尝试左右并排，
            // 避免在已有两栏布局时重复打开引导。
            if (expanded) return;
            setTimeout(() => { try { ctx.sidebarRight.openTab(KIND_GUIDE, { params: { sessionId }, preferNewPane: true }); } catch (e) { /* ignore */ } }, 320);
          };
          attempt(0);
        };

        try {
          ctx.effect(() => ctx.sidebarRightTabs.register({
            id: TAB_ID_PREVIEW, kind: KIND_PREVIEW,
            title: () => tx(bind(), 'tab.preview'),
            guide: [{ id: 'xb-game-preview', order: 4, title: () => tx(bind(), 'tab.preview'), description: () => tx(bind(), 'guide.previewDesc') }],
          }), 'xb-studio: preview tab type');
          ctx.effect(() => ctx.sidebarRightTabs.register({
            id: TAB_ID_GUIDE, kind: KIND_GUIDE,
            title: () => tx(bind(), 'tab.guide'),
            guide: [{ id: 'xb-game-guide', order: 5, title: () => tx(bind(), 'tab.guide'), description: () => tx(bind(), 'guide.guideDesc') }],
          }), 'xb-studio: guide tab type');
        } catch (e) { try { console.warn('[xb-studio] sidebar tab registration failed', e); } catch (e2) {} }

        try {
          ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
            name: 'sidebar.right.pane.tab', key: TAB_ID_PREVIEW, locale: NS,
            inject: (sessionId) => ({ sessionId, ctx, openGuide: () => openGuide(sessionId) }),
          }, PreviewBody));
          ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
            name: 'sidebar.right.pane.tab', key: TAB_ID_GUIDE, locale: NS,
            inject: (sessionId) => ({ sessionId, ctx, openPreview: () => openPreview(sessionId) }),
          }, GuideBody));
          ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
            name: 'conversation.session.header.utilities', id: 'xb-game-workbench', order: -4, locale: NS,
            inject: (sessionId) => ({ sessionId, ctx, openWorkbench: (o) => openWorkbench(sessionId, o) }),
          }, HeaderGameButton));
        } catch (e) { try { console.warn('[xb-studio] slot registration failed', e); } catch (e2) {} }
      },
    };
  },
});
