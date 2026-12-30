/* =========================================================================
 * dsh-xiaobao-game-engine / client.js —— 小宝游戏引擎 · 实时工作台（DSH Web 客户端插件）
 *
 * v2.3 · 全界面视觉升级（「星夜工作台」设计体系）
 * 手写客户端模块（无构建）：右侧栏两个页面 + 会话顶栏「工作台」入口
 *   1) 游戏预览：实时 iframe 预览（HTML 源码直出 / Cocos 构建产物）+ 自动刷新；
 *      选区模式（悬停高亮元素、点击选中、拖拽框选）→ 选区卡片 → 发送给 AI / 放入输入框 /
 *      AI 直接修改；自动演示；录制演示视频 + AI 审片；工程切换；重新构建并验收。
 *   2) AI 引导：多智能体评审（5 角色 + 制作人）→ 现状判断 + 问题/亮点 + 3–5 个可执行方案；
 *      一键「采用并执行」/「放入输入框」/「复制」；自动评审开关；手动聚焦重分析；历史评审回看。
 *   3) 会话顶栏「游戏」入口 + 功能导览：打开工作台；检测到当前工作区有游戏工程时自动打开一次。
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
    const VERSION = '4.0.0';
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
      tourSeen: () => 'xb.tourSeen',
      tab: (sid) => 'xb.tab.' + sid,
    };
    const autoOpened = new Set();
    let _base = null;
    let _discovering = null;
    let _uid = 0;
    const nextUid = () => 'xb' + (++_uid);

    /* ============================== 文案（中/英） ============================== */
    const DICT = {
      zh: {
        'tab.preview': '游戏预览', 'tab.guide': 'AI 引导',
        'guide.previewDesc': '实时看游戏：点选/框选画面区域 → 让 AI 直接改；自动演示、构建验收、录制视频与 AI 审片。',
        'guide.guideDesc': '5 个 AI 角色 + 制作人评审下一步：问题、分歧与 3–5 个可执行方案，一键交给 AI。',
        'header.btn': '游戏', 'header.sub': '工作台', 'header.title': '打开小宝游戏工作台（预览 · 选区修改 · AI 引导 · 视频）',
        'header.autoOpened': '已打开游戏工作台',
        'app.previewTitle': '游戏预览', 'app.previewSub': '小宝游戏引擎 · 实时工作台',
        'app.guideTitle': 'AI 开发引导', 'app.guideSub': '小宝游戏引擎 · 多智能体评审',
        'app.version': 'v4.0.0 · 原创游戏工作台',
        'common.refresh': '刷新', 'common.cancel': '取消', 'common.copy': '复制', 'common.copied': '已复制', 'common.retry': '重试',
        'common.close': '关闭', 'common.loading': '加载中…', 'common.details': '详情', 'common.hide': '收起',
        'common.recommended': '推荐', 'common.optional': '可选', 'common.working': '进行中…', 'common.done': '完成', 'common.doing': '进行中', 'common.wait': '等待',
        'proj.switch': '切换工程', 'proj.search': '搜索工程…', 'proj.count': '共 {n} 个工程', 'proj.workspace': '工作区',
        'proj.engine.cocos': 'Cocos', 'proj.engine.html': 'HTML', 'proj.engine.godot': 'Godot', 'proj.levels': '{n} 关', 'proj.built': '已构建', 'proj.noBuild': '未构建',
        'preview.select': '选区', 'preview.select.on': '退出选区', 'preview.auto': '自动演示', 'preview.auto.on': '停止演示',
        'preview.autoShort': '演示', 'preview.rebuild': '构建验收', 'preview.rebuildShort': '构建', 'preview.rebuildLong': '重新构建并验收',
        'preview.record': '录制', 'preview.video': '视频', 'preview.aiGuide': 'AI 引导', 'preview.more': '更多',
        'preview.reload': '刷新预览', 'preview.device': '画面比例', 'preview.device.auto': '自适应', 'preview.device.landscape': '横屏 16:9', 'preview.device.portrait': '竖屏 9:16',
        'preview.openBrowser': '在浏览器打开预览', 'preview.openBrowserDesc': '独立大窗口查看',
        'preview.hint': '点击选中按钮/元素，或拖拽框选区域', 'preview.hintHover': '点击选中 {name}；拖拽可框选任意区域',
        'preview.selExit': '退出', 'preview.live': '实时', 'preview.stale': '源码比构建新，当前预览还是上次构建的版本', 'preview.staleBtn': '重新构建并验收',
        'preview.notBuilt.title': '还没有可预览的构建', 'preview.notBuilt.desc': '这个 Cocos 工程还没有 Web 构建产物。运行一次构建并验收，就可以在这里实时预览、选区修改。',
        'preview.notBuilt.btn': '构建并验收', 'preview.notBuilt.hint': '会执行：Cocos CLI 构建 → 运行时仿真 → 浏览器验收 → 视觉/审计',
        'preview.noProject.title': '工作区里还没有游戏工程', 'preview.noProject.desc': '让 AI 用一句话创建一个游戏，或把已有工程放进工作区；这里就会亮起实时预览与 AI 开发引导。',
        'preview.noProject.cta': '让 AI 创建第一个游戏', 'preview.noProject.draft': '用小宝游戏引擎做一个游戏：',
        'preview.noProject.tip': '也可以直接说：「做一个僵尸围山门的塔防，30 关，手机横屏」或「用这份资料做一个 Cocos 游戏」。',
        'preview.workspace': '工作区', 'preview.emptyGame': '游戏正在启动…', 'preview.emptyGameSub': '首次加载通常 2–5 秒；Cocos 工程会加载 WebGL 运行时',
        'preview.gameError': '预览加载失败', 'preview.retry': '重试', 'preview.reloadDone': '已刷新预览', 'preview.reloadAuto': '检测到更新，已自动刷新',
        'preview.reloadPage': '刷新工作台界面', 'preview.reloadPageDesc': '插件更新后加载最新界面',
        'preview.status.auto': '自动演示中', 'preview.status.playing': '进行中', 'preview.status.won': '通关', 'preview.status.lost': '失败', 'preview.status.idle': '待开始',
        'preview.building': '正在构建并验收…', 'preview.buildDone': '构建验收通过', 'preview.buildFail': '构建验收未通过',
        'preview.buildSteps': 'Cocos CLI 构建 → 逐关仿真 → 浏览器验收 → 视觉 / Bot / 审计',
        'preview.recording': '正在录制演示视频（{s} 秒）…', 'preview.recordingDesc': '录制真实游戏画面，完成后自动转 MP4 / GIF / 分镜',
        'preview.recordDone': '演示视频已生成', 'preview.recordFail': '视频录制失败', 'preview.recordMenu': '录制演示视频', 'preview.recordReviewOpt': '录完顺便做 AI 审片',
        'preview.recordSec': '录制 {s} 秒', 'preview.recordSecHint.5': '快速片段', 'preview.recordSecHint.8': '推荐 · 完整节奏', 'preview.recordSecHint.12': '多波次展示',
        'preview.recordStart': '开始录制', 'preview.recordAutoNote': '自动进入典型关卡并演示真实玩法',
        'preview.video.title': '演示视频', 'preview.video.sub': '真实游戏画面 · 自动演示 · 可 AI 审片',
        'preview.video.none': '还没有录制过演示视频', 'preview.video.noneDesc': '录一段真实游戏画面（默认 8 秒，自动演示），用于分享、发布，或交给 AI 审片。',
        'preview.video.recordNow': '录制 8 秒演示', 'preview.video.aiReview': 'AI 审片', 'preview.video.reviewing': 'AI 正在审片…',
        'preview.video.openMp4': '打开 MP4', 'preview.video.openGif': '打开 GIF', 'preview.video.storyboard': '分镜', 'preview.video.poster': '海报', 'preview.video.reviewTitle': 'AI 审片意见',
        'preview.video.noReview': '还没有审片意见', 'preview.video.noReviewDesc': '让多模态 AI 看海报 + 分镜 + GIF 关键帧 + 验收数据，给出评分、问题与改进建议。',
        'preview.video.issues': '问题', 'preview.video.suggestions': '建议', 'preview.video.strengths': '亮点',
        'preview.video.verdict.keep': '可保持', 'preview.video.verdict.polish': '可打磨', 'preview.video.verdict.rework': '建议返工',
        'preview.video.reviewSource.heuristic': '规则引擎（AI 暂不可用）',
        'preview.video.scanTitle': 'AI 正在看画面…', 'preview.video.scanDesc': '读取海报 / 分镜 / GIF 关键帧与验收数据，约 20–40 秒', 'preview.video.reviewDone': 'AI 审片完成', 'preview.video.reviewFail': 'AI 审片失败',
        'preview.video.history': '历史视频', 'preview.video.emptyCta': '开始录制',
        'preview.newReview': '导师已更新建议', 'preview.viewGuide': '查看方案',
        'preview.quickResult': 'AI 已直接修改并通过验收', 'preview.quickFiles': '改动文件', 'preview.quickCheck': '验收', 'preview.quickRunId': 'runId', 'preview.quickGuide': '查看 AI 引导',
        'preview.selectionTitle': '修改选中区域', 'preview.selectionSub': '选中区域会随截图一起交给 AI；只改这一块，不动其它',
        'preview.selectionRegion': '选区', 'preview.selectionHit': '命中', 'preview.selectionScene': '画面', 'preview.selectionShot': '截图', 'preview.selectionNode': '节点',
        'preview.selectionInstrLabel': '想怎么改？', 'preview.selectionInstrHint': '⌘↵ 发送给 AI', 'preview.selectionInstr': '例如：把这个按钮改得更醒目；把标题文字放大；配色再暖一点…',
        'preview.selectionSend': '发送给 AI 修改', 'preview.selectionSendHint': '把截图 + 命中信息 + 要求发给对话里的 AI，由它修改并验收',
        'preview.selectionDraft': '放入输入框', 'preview.selectionDraftHint': '先放进输入框，改好提示词再发送',
        'preview.selectionQuick': 'AI 直接改', 'preview.selectionQuickHint': '代码构建模型直接改源码并自动验收（失败自动回滚）',
        'preview.selectionCopy': '复制描述', 'preview.selectionReselect': '重新选择', 'preview.regionDefault': '区域',
        'preview.mode.send.t': '发送给 AI', 'preview.mode.send.d': '带截图发进对话，AI 改代码并跑完整验收',
        'preview.mode.quick.t': 'AI 直接改', 'preview.mode.quick.d': '不进对话，模型精确替换源码 + 自动验收 / 回滚',
        'preview.mode.draft.t': '放入输入框', 'preview.mode.draft.d': '先编辑提示词，确认后再发送',
        'preview.chip.bigger': '更醒目', 'preview.chip.biggerText': '把这里改得更醒目、更有主次',
        'preview.chip.color': '改配色', 'preview.chip.colorText': '调整这里的配色，让它更协调、更有质感',
        'preview.chip.copy': '改文案', 'preview.chip.copyText': '把这里的文字改得更清晰、更贴合题材',
        'preview.chip.size': '放大', 'preview.chip.sizeText': '把这里放大一些，注意不要和其他元素重叠',
        'preview.chip.simplify': '简化', 'preview.chip.simplifyText': '简化这里，去掉不必要的视觉噪音',
        'preview.chip.what': '这是什么', 'preview.chip.whatText': '解释这里是什么、目前有什么问题，并给出改进建议',
        'preview.sent': '已发送给 AI，正在修改…', 'preview.sentQueued': '已加入队列：AI 完成当前任务后会处理这条修改',
        'preview.draftDone': '已放入输入框，可继续编辑后发送', 'preview.draftCopied': '已复制到剪贴板，请粘贴到输入框', 'preview.copyDone': '已复制修改描述',
        'preview.quickRunning': 'AI 正在改代码并验收…', 'preview.quickRunningDesc': '生成精确修改 → 应用 → 构建 / 数据 / 仿真 / 浏览器 / 视觉 / 审计；失败会自动回滚',
        'preview.quickStep1': '理解选区与相关源码', 'preview.quickStep2': '生成并校验精确修改', 'preview.quickStep3': '应用改动 · 备份原文件', 'preview.quickStep4': '完整验收（构建 / 仿真 / 浏览器 / 视觉 / 审计）', 'preview.quickStep5': '通过保留 · 失败自动回滚',
        'preview.quickFlowNote': '预计流程（以实际验收为准）· HTML 约 5–15 秒，Cocos 约 40–90 秒',
        'preview.quickFail': 'AI 直接修改未成功', 'preview.quickNeedSpec': '这条修改涉及关卡数值 / 规则参数（规格字段），建议改用「发送给 AI 修改」走 game_spec update。',
        'preview.quickUseAgent': '改用「发送给 AI 修改」', 'preview.quickRolledBack': '源码已回滚并恢复原验收状态', 'preview.quickRolledBackFail': '回滚 / 恢复现场未完全成功，请查看工程状态',
        'preview.quickRetry': '再试一次', 'preview.quickBack': '返回修改',
        'preview.selectionSaveFail': '选区保存失败，请重试', 'preview.shellNotReady': '预览还没就绪，稍等一秒再试',
        'preview.sendNoAgentTitle': '当前会话没有运行中的 Agent', 'preview.sendNoAgentFallback': '已改为放入输入框，发送即可让 AI 处理',
        'preview.noFiles': '没有可改的源码', 'preview.overwriteAsk': '正在重试…',
        'preview.fps': 'FPS', 'preview.res': '{w}×{h}', 'preview.built': '构建通过', 'preview.noBuildTag': '未构建', 'preview.staleTag': '有改动',
        'guide.focusPh': '聚焦方向（可选）', 'guide.analyze': '重新分析', 'guide.analyzing': '评审中…',
        'guide.autoReview': '自动评审', 'guide.autoReviewHint': '每次构建 / 验收 / 直接修改 / 录制完成后自动重新评审', 'guide.autoOn': '已开启自动评审', 'guide.autoOff': '已关闭自动评审',
        'guide.focusPresets': '快捷聚焦', 'guide.focus.clear': '清空聚焦',
        'guide.running.title': 'AI 导师团正在评审…', 'guide.running.desc': '5 个角色并行审阅（关卡 / 系统 / 玩家 / 美术 / QA），再由制作人综合取舍；约 20–60 秒。',
        'guide.running.again': '正在重新评审，下方为上一次结果…',
        'guide.empty.title': '还没有评审结果', 'guide.empty.desc': '让 5 位 AI 角色从关卡、系统、玩家、美术、QA 视角审阅当前游戏，再由制作人综合成 3–5 个可执行的下一步方案。',
        'guide.empty.cta': '让导师团开始分析', 'guide.empty.note': '输入是真实的验收报告、关卡/Bot 数据、门禁与截图，不是空泛建议。',
        'guide.error': '评审失败', 'guide.savedAt': '评审于', 'guide.trigger': '触发', 'guide.source': '来源',
        'guide.source.multi': '多智能体 5 角色', 'guide.source.partial': '多智能体（部分角色）', 'guide.source.rolefallback': '角色评审 + 规则方案', 'guide.source.heuristic': '规则引擎（AI 不可用）',
        'guide.trigger.manual': '手动分析', 'guide.trigger.first': '首次打开工程', 'guide.trigger.changed': '工程更新', 'guide.trigger.autoBuild': '验收 / 构建更新', 'guide.trigger.autoSource': '源码变更', 'guide.trigger.tool': '工具完成', 'guide.trigger.quick': 'AI 直接修改完成', 'guide.trigger.video': '录完演示视频',
        'guide.strengths': '做得好的地方', 'guide.problems': '值得优先解决的问题', 'guide.options': '下一步方案', 'guide.optionsDesc': '选一个直接让 AI 执行，或放入输入框自己调整；每个方案都带依据、步骤与验收要求。',
        'guide.roleOpinions': '5 位角色意见', 'guide.roleOpinionsHint': '展开看每个角色发现的细节与提案', 'guide.disagreements': '角色分歧与取舍', 'guide.nextQuestion': '需要你拍板', 'guide.llmOff': 'AI 暂不可用，当前为规则引擎方案（仍依据真实验收数据排序）。',
        'guide.v25.journey': '7 步开发路线', 'guide.v25.progress': '{done}/{total} 步已完成', 'guide.v25.stepDone': '完成', 'guide.v25.stepNow': '进行中', 'guide.v25.stepTodo': '待做',
        'guide.v25.youAreHere': '你现在在这里', 'guide.v25.checkup': '全流程体检', 'guide.v25.checkupHint': '6 个问题，用大白话看整体状态', 'guide.v25.status.good': '挺好', 'guide.v25.status.ok': '还行', 'guide.v25.status.todo': '要补', 'guide.v25.status.unknown': '没验',
        'guide.v25.next': '现在最值得做的一件事', 'guide.v25.why': '为什么先做它', 'guide.v25.doneWhen': '做完怎么算成了', 'guide.v25.copyPrompt': '复制这段话给 AI', 'guide.v25.useFocus': '聚焦这件事再分析', 'guide.v25.copiedPrompt': '已复制，可以粘贴给 AI', 'guide.v25.whatGet': '做完能得到',
        'guide.v25.terms': '术语翻译成人话', 'guide.v25.termsHint': '看不懂的术语，点开看一句解释',
        'guide.apply': '采用并执行', 'guide.applying': '发送中…', 'guide.applied': '已发送给 AI，正在执行', 'guide.appliedQueued': '已发送（排队中，AI 完成当前任务后执行）',
        'guide.draft': '放入输入框', 'guide.copyPlan': '复制方案', 'guide.sendFail': '发送失败', 'guide.copiedPlan': '方案已复制', 'guide.draftDone': '方案已放入输入框',
        'guide.effort': '工作量', 'guide.impact': '影响', 'guide.risk': '风险', 'guide.files': '可能涉及', 'guide.why': '为什么现在做', 'guide.evidence': '依据', 'guide.plan': '执行步骤',
        'guide.effort.S': '小', 'guide.effort.M': '中', 'guide.effort.L': '大', 'guide.impact.high': '影响大', 'guide.impact.medium': '影响中', 'guide.impact.low': '影响小',
        'guide.sev.high': '高', 'guide.sev.medium': '中', 'guide.sev.low': '低', 'guide.recommended': '首选', 'guide.details': '展开依据与步骤', 'guide.hideDetails': '收起依据与步骤',
        'guide.next': '下一步建议', 'guide.history': '历史评审', 'guide.historyCount': '历史 {n}', 'guide.historyEmpty': '还没有历史评审', 'guide.viewingHistory': '正在查看历史评审', 'guide.backLatest': '回到最新评审',
        'guide.justUpdated': '已更新', 'guide.rolesOk': '{n}/5 角色完成', 'guide.reviewCount': '已评审 {n} 次', 'guide.roleDone': '已完成', 'guide.roleFailed': '未完成', 'guide.roleFindings': '发现', 'guide.roleProposals': '角色提案',
        'guide.footer': '评审由真实验收数据 + 截图驱动；方案可一键交给对话里的 AI 执行，完成后会自动重新评审。',
        'guide.noAgentTitle': '当前会话没有运行中的 Agent', 'guide.noAgentFallback': '已改为放入输入框，直接发送即可让 AI 执行该方案',
        'guide.promptCopied': '已复制', 'guide.focusTag': '聚焦',
        'tour.title': '小宝游戏引擎 · 实时工作台', 'tour.sub': '预览 · 选区直接改 · 多智能体引导 · 视频审片',
        'tour.intro': '所有能力都在对话右侧栏里：左边看真实游戏、点哪改哪；右边让 AI 导师团告诉下一步做什么。',
        'tour.gotit': '开始使用', 'tour.shortcuts': '快捷键', 'tour.featureList': '功能地图',
        'tour.f1.t': '实时预览', 'tour.f1.d': '真实游戏画面（不是截图）：HTML 源码即时生效，Cocos 自动加载构建产物，源码或构建变化自动刷新。', 'tour.f1.h': '顶栏「游戏」→ 游戏预览',
        'tour.f2.t': '选区修改', 'tour.f2.d': '点「选区」后悬停高亮，点按钮或拖拽框选任意区域，自动截图并带上命中信息，让 AI 只改这一块。', 'tour.f2.h': '选区 → 点击 / 拖拽 → 写要求',
        'tour.f3.t': 'AI 直接改', 'tour.f3.d': '代码构建模型输出精确查找替换，自动备份、跑完整验收；通过保留，失败自动回滚，无需等待对话。', 'tour.f3.h': '选区卡片 → AI 直接改',
        'tour.f4.t': '多智能体引导', 'tour.f4.d': '5 个角色（关卡 / 系统 / 玩家 / 美术 / QA）+ 制作人综合出 3–5 个带证据、步骤和风险的方案；构建、验收、修改后自动评审。', 'tour.f4.h': 'AI 引导 → 方案卡 → 采用并执行',
        'tour.f5.t': '演示视频', 'tour.f5.d': '一键录 5 / 8 / 12 秒真实游戏画面，自动转 MP4、GIF、海报和 3×2 分镜，可直接分享或发布。', 'tour.f5.h': '录制 → 自动演示 → 视频窗口',
        'tour.f6.t': 'AI 审片', 'tour.f6.d': '多模态 AI 看海报 + 分镜 + GIF 关键帧 + 验收数据，给出评分、结论、带画面证据的问题与优先级建议。', 'tour.f6.h': '视频窗口 → AI 审片',
        'tour.sc1': '全屏 / 还原右侧栏', 'tour.sc2': '左右分屏', 'tour.sc3': '展开 / 收起右侧栏', 'tour.sc4': '退出选区 / 关闭弹层', 'tour.sc5': '选区里发送给 AI',
        'tour.note': '提示：横屏游戏建议按 ⌥⌘↩ 全屏右侧栏，预览会大很多；所有运行时数据都写在工程 .xiaobao/ 与 videos/，不会污染源码。',
        'tour.refresh': '刷新界面（加载最新插件）', 'tour.version': '小宝游戏引擎 v4.0.0 · 原创游戏工作台 · WebGL 3D · AI 引导 2.0',
      },
      en: {
        'tab.preview': 'Game Preview', 'tab.guide': 'AI Director',
        'guide.previewDesc': 'Live preview: click or drag a region and let AI edit it; auto demo, build & check, video recording and AI review.',
        'guide.guideDesc': '5 AI roles + producer review the next steps: problems, trade-offs and 3–5 executable options, one click to hand to AI.',
        'header.btn': 'Studio', 'header.sub': '', 'header.title': 'Open Xiaobao Game Studio (preview · region edit · AI director · video)',
        'header.autoOpened': 'Game Studio opened',
        'app.previewTitle': 'Game Preview', 'app.previewSub': 'Xiaobao Game Engine · Live Studio',
        'app.guideTitle': 'AI Director', 'app.guideSub': 'Xiaobao Game Engine · Multi-agent review',
        'app.version': 'v4.0.0 · Original Game Studio',
        'common.refresh': 'Refresh', 'common.cancel': 'Cancel', 'common.copy': 'Copy', 'common.copied': 'Copied', 'common.retry': 'Retry',
        'common.close': 'Close', 'common.loading': 'Loading…', 'common.details': 'Details', 'common.hide': 'Collapse',
        'common.recommended': 'Recommended', 'common.optional': 'optional', 'common.working': 'Working…', 'common.done': 'Done', 'common.doing': 'Now', 'common.wait': 'Wait',
        'proj.switch': 'Switch project', 'proj.search': 'Search projects…', 'proj.count': '{n} projects', 'proj.workspace': 'Workspace',
        'proj.engine.cocos': 'Cocos', 'proj.engine.html': 'HTML', 'proj.engine.godot': 'Godot', 'proj.levels': '{n} levels', 'proj.built': 'Built', 'proj.noBuild': 'Not built',
        'preview.select': 'Select', 'preview.select.on': 'Exit select', 'preview.auto': 'Auto demo', 'preview.auto.on': 'Stop demo',
        'preview.autoShort': 'Demo', 'preview.rebuild': 'Build & check', 'preview.rebuildShort': 'Build', 'preview.rebuildLong': 'Rebuild & check',
        'preview.record': 'Record', 'preview.video': 'Video', 'preview.aiGuide': 'AI Director', 'preview.more': 'More',
        'preview.reload': 'Reload preview', 'preview.device': 'Aspect', 'preview.device.auto': 'Fit', 'preview.device.landscape': 'Landscape 16:9', 'preview.device.portrait': 'Portrait 9:16',
        'preview.openBrowser': 'Open preview in browser', 'preview.openBrowserDesc': 'Larger standalone window',
        'preview.hint': 'Click to select a button/element, or drag to select a region', 'preview.hintHover': 'Click to select {name}; drag to select any region',
        'preview.selExit': 'Exit', 'preview.live': 'Live', 'preview.stale': 'Source is newer than the build; preview shows the last build', 'preview.staleBtn': 'Rebuild & check',
        'preview.notBuilt.title': 'No preview build yet', 'preview.notBuilt.desc': 'This Cocos project has no web build yet. Run Build & check once, then live preview and region editing become available here.',
        'preview.notBuilt.btn': 'Build & check', 'preview.notBuilt.hint': 'Runs: Cocos CLI build → runtime sim → browser check → visual / audit',
        'preview.noProject.title': 'No game project in this workspace', 'preview.noProject.desc': 'Ask AI to create a game from one sentence, or drop an existing project into the workspace; live preview and the AI director will appear here.',
        'preview.noProject.cta': 'Ask AI to create the first game', 'preview.noProject.draft': 'Use Xiaobao Game Engine to build a game: ',
        'preview.noProject.tip': 'You can also say: “build a zombie tower defense, 30 levels, landscape” or “build a Cocos game from this doc”.',
        'preview.workspace': 'Workspace', 'preview.emptyGame': 'Game is starting…', 'preview.emptyGameSub': 'First load usually takes 2–5s; Cocos projects load the WebGL runtime',
        'preview.gameError': 'Preview failed to load', 'preview.retry': 'Retry', 'preview.reloadDone': 'Preview reloaded', 'preview.reloadAuto': 'Update detected; reloaded automatically',
        'preview.reloadPage': 'Reload studio UI', 'preview.reloadPageDesc': 'Load the latest UI after plugin updates',
        'preview.status.auto': 'Auto demo', 'preview.status.playing': 'Playing', 'preview.status.won': 'Won', 'preview.status.lost': 'Lost', 'preview.status.idle': 'Idle',
        'preview.building': 'Building & checking…', 'preview.buildDone': 'Build & check passed', 'preview.buildFail': 'Build & check failed',
        'preview.buildSteps': 'Cocos CLI build → level sim → browser check → visual / bot / audit',
        'preview.recording': 'Recording demo video ({s}s)…', 'preview.recordingDesc': 'Capturing real gameplay; converting to MP4 / GIF / storyboard',
        'preview.recordDone': 'Demo video is ready', 'preview.recordFail': 'Video recording failed', 'preview.recordMenu': 'Record demo video', 'preview.recordReviewOpt': 'Also run AI video review',
        'preview.recordSec': 'Record {s}s', 'preview.recordSecHint.5': 'Quick clip', 'preview.recordSecHint.8': 'Recommended · full pacing', 'preview.recordSecHint.12': 'Multi-wave showcase',
        'preview.recordStart': 'Start recording', 'preview.recordAutoNote': 'Enters a typical level and auto-plays real gameplay',
        'preview.video.title': 'Demo video', 'preview.video.sub': 'Real gameplay · auto demo · AI review ready',
        'preview.video.none': 'No demo video yet', 'preview.video.noneDesc': 'Record real gameplay (8s, auto demo) for sharing, publishing, or AI review.',
        'preview.video.recordNow': 'Record 8s demo', 'preview.video.aiReview': 'AI review', 'preview.video.reviewing': 'AI is reviewing…',
        'preview.video.openMp4': 'Open MP4', 'preview.video.openGif': 'Open GIF', 'preview.video.storyboard': 'Storyboard', 'preview.video.poster': 'Poster', 'preview.video.reviewTitle': 'AI review',
        'preview.video.noReview': 'No review yet', 'preview.video.noReviewDesc': 'Let multimodal AI inspect poster + storyboard + GIF keyframes + check data for a score, issues and suggestions.',
        'preview.video.issues': 'Issues', 'preview.video.suggestions': 'Suggestions', 'preview.video.strengths': 'Strengths',
        'preview.video.verdict.keep': 'Keep', 'preview.video.verdict.polish': 'Polish', 'preview.video.verdict.rework': 'Rework',
        'preview.video.reviewSource.heuristic': 'Rule engine (AI unavailable)',
        'preview.video.scanTitle': 'AI is watching the frames…', 'preview.video.scanDesc': 'Reading poster / storyboard / GIF keyframes and check data; ~20–40s', 'preview.video.reviewDone': 'AI review complete', 'preview.video.reviewFail': 'AI review failed',
        'preview.video.history': 'Videos', 'preview.video.emptyCta': 'Start recording',
        'preview.newReview': 'Director updated suggestions', 'preview.viewGuide': 'View options',
        'preview.quickResult': 'AI edited and passed checks', 'preview.quickFiles': 'Files changed', 'preview.quickCheck': 'Checks', 'preview.quickRunId': 'runId', 'preview.quickGuide': 'View AI Director',
        'preview.selectionTitle': 'Modify selection', 'preview.selectionSub': 'Only the selected area is sent to AI; other parts stay untouched',
        'preview.selectionRegion': 'Region', 'preview.selectionHit': 'Hit', 'preview.selectionScene': 'Scene', 'preview.selectionShot': 'Shot', 'preview.selectionNode': 'Node',
        'preview.selectionInstrLabel': 'What should change?', 'preview.selectionInstrHint': '⌘↵ send to AI', 'preview.selectionInstr': 'e.g. make this button stand out; enlarge the title; warmer palette…',
        'preview.selectionSend': 'Send to AI', 'preview.selectionSendHint': 'Send screenshot + hit info + request to the agent for editing and checks',
        'preview.selectionDraft': 'Put in composer', 'preview.selectionDraftHint': 'Edit the prompt in the composer before sending',
        'preview.selectionQuick': 'AI quick edit', 'preview.selectionQuickHint': 'The coding model patches source and runs checks; auto rollback on failure',
        'preview.selectionCopy': 'Copy description', 'preview.selectionReselect': 'Reselect', 'preview.regionDefault': 'Region',
        'preview.mode.send.t': 'Send to AI', 'preview.mode.send.d': 'Sends screenshot to the chat; agent edits and runs full checks',
        'preview.mode.quick.t': 'AI quick edit', 'preview.mode.quick.d': 'No chat: exact source edits + auto checks / rollback',
        'preview.mode.draft.t': 'Put in composer', 'preview.mode.draft.d': 'Edit the prompt first, then send',
        'preview.chip.bigger': 'Stand out', 'preview.chip.biggerText': 'Make this stand out more with clearer hierarchy',
        'preview.chip.color': 'Recolor', 'preview.chip.colorText': 'Adjust colors here to be more harmonious and polished',
        'preview.chip.copy': 'Copy text', 'preview.chip.copyText': 'Rewrite the text here to be clearer and fit the theme',
        'preview.chip.size': 'Enlarge', 'preview.chip.sizeText': 'Make this larger without overlapping other elements',
        'preview.chip.simplify': 'Simplify', 'preview.chip.simplifyText': 'Simplify this area and remove visual noise',
        'preview.chip.what': 'What is this', 'preview.chip.whatText': 'Explain what this area is, what problems it has, and suggest improvements',
        'preview.sent': 'Sent to AI; editing…', 'preview.sentQueued': 'Queued: AI will handle this right after its current task',
        'preview.draftDone': 'Added to composer; edit and send', 'preview.draftCopied': 'Copied; paste into composer', 'preview.copyDone': 'Description copied',
        'preview.quickRunning': 'AI is editing and running checks…', 'preview.quickRunningDesc': 'Generate exact edits → apply → build/data/sim/browser/visual/audit; auto rollback on failure',
        'preview.quickStep1': 'Understand selection & source', 'preview.quickStep2': 'Generate and validate exact edits', 'preview.quickStep3': 'Apply edits · back up originals', 'preview.quickStep4': 'Full checks (build / sim / browser / visual / audit)', 'preview.quickStep5': 'Keep on pass · auto rollback on fail',
        'preview.quickFlowNote': 'Expected flow (actual checks prevail) · HTML ~5–15s, Cocos ~40–90s',
        'preview.quickFail': 'AI quick edit failed', 'preview.quickNeedSpec': 'This touches spec-driven level/rule values; use “Send to AI” so it goes through game_spec update.',
        'preview.quickUseAgent': 'Use “Send to AI”', 'preview.quickRolledBack': 'Source rolled back and previous checks restored', 'preview.quickRolledBackFail': 'Rollback/restore was incomplete; inspect project state',
        'preview.quickRetry': 'Try again', 'preview.quickBack': 'Back to edit',
        'preview.selectionSaveFail': 'Failed to save selection', 'preview.shellNotReady': 'Preview not ready yet; try again in a second',
        'preview.sendNoAgentTitle': 'No live agent in this session', 'preview.sendNoAgentFallback': 'Moved to composer; send it to let AI handle this',
        'preview.noFiles': 'No editable source files', 'preview.overwriteAsk': 'Retrying…',
        'preview.fps': 'FPS', 'preview.res': '{w}×{h}', 'preview.built': 'Checks OK', 'preview.noBuildTag': 'Not built', 'preview.staleTag': 'Changed',
        'guide.focusPh': 'Focus (optional)', 'guide.analyze': 'Re-analyze', 'guide.analyzing': 'Analyzing…',
        'guide.autoReview': 'Auto review', 'guide.autoReviewHint': 'Re-run review after each build, check, quick edit or recording', 'guide.autoOn': 'Auto review enabled', 'guide.autoOff': 'Auto review disabled',
        'guide.focusPresets': 'Quick focus', 'guide.focus.clear': 'Clear focus',
        'guide.running.title': 'AI director panel is reviewing…', 'guide.running.desc': '5 roles in parallel (levels / systems / player / art / QA), then a producer synthesizes options; ~20–60s.',
        'guide.running.again': 'Re-analyzing; showing the previous result below…',
        'guide.empty.title': 'No review yet', 'guide.empty.desc': 'Let 5 AI roles review the game from level, system, player, art and QA angles, then the producer synthesizes 3–5 executable next steps.',
        'guide.empty.cta': 'Start director review', 'guide.empty.note': 'Grounded in real check reports, level/bot data, gates and screenshots.',
        'guide.error': 'Review failed', 'guide.savedAt': 'Reviewed', 'guide.trigger': 'Trigger', 'guide.source': 'Source',
        'guide.source.multi': 'Multi-agent (5 roles)', 'guide.source.partial': 'Multi-agent (partial)', 'guide.source.rolefallback': 'Roles + rule-based options', 'guide.source.heuristic': 'Rule engine (AI unavailable)',
        'guide.trigger.manual': 'Manual', 'guide.trigger.first': 'First open', 'guide.trigger.changed': 'Project updated', 'guide.trigger.autoBuild': 'Check/build updated', 'guide.trigger.autoSource': 'Source changed', 'guide.trigger.tool': 'Tool finished', 'guide.trigger.quick': 'AI quick edit finished', 'guide.trigger.video': 'Video recorded',
        'guide.strengths': 'What works', 'guide.problems': 'Worth fixing first', 'guide.options': 'Next-step options', 'guide.optionsDesc': 'Pick one to hand to AI, or put it in the composer to adjust. Each option carries evidence, steps and acceptance criteria.',
        'guide.roleOpinions': 'Role opinions', 'guide.roleOpinionsHint': 'Expand to see each role’s findings and proposals', 'guide.disagreements': 'Disagreements & trade-offs', 'guide.nextQuestion': 'Decision needed', 'guide.llmOff': 'AI unavailable; showing rule-engine options grounded in real check data.',
        'guide.v25.journey': 'Your 7-step journey', 'guide.v25.progress': '{done}/{total} steps done', 'guide.v25.stepDone': 'Done', 'guide.v25.stepNow': 'Now', 'guide.v25.stepTodo': 'To do',
        'guide.v25.youAreHere': 'You are here', 'guide.v25.checkup': 'Whole-game check-up', 'guide.v25.checkupHint': 'Six plain-language questions about the whole game', 'guide.v25.status.good': 'Good', 'guide.v25.status.ok': 'OK', 'guide.v25.status.todo': 'To fix', 'guide.v25.status.unknown': 'Not checked',
        'guide.v25.next': 'Do this one thing next', 'guide.v25.why': 'Why this first', 'guide.v25.doneWhen': "You're done when", 'guide.v25.copyPrompt': 'Copy this prompt for AI', 'guide.v25.useFocus': 'Focus a review on this', 'guide.v25.copiedPrompt': 'Copied — paste it to AI', 'guide.v25.whatGet': 'What you get',
        'guide.v25.terms': 'Jargon, translated', 'guide.v25.termsHint': 'Open if a term feels unclear',
        'guide.apply': 'Apply & run', 'guide.applying': 'Sending…', 'guide.applied': 'Sent to AI; running', 'guide.appliedQueued': 'Sent (queued; runs after current task)',
        'guide.draft': 'Put in composer', 'guide.copyPlan': 'Copy plan', 'guide.sendFail': 'Send failed', 'guide.copiedPlan': 'Plan copied', 'guide.draftDone': 'Plan added to composer',
        'guide.effort': 'Effort', 'guide.impact': 'Impact', 'guide.risk': 'Risk', 'guide.files': 'Likely files', 'guide.why': 'Why now', 'guide.evidence': 'Evidence', 'guide.plan': 'Steps',
        'guide.effort.S': 'S', 'guide.effort.M': 'M', 'guide.effort.L': 'L', 'guide.impact.high': 'High', 'guide.impact.medium': 'Medium', 'guide.impact.low': 'Low',
        'guide.sev.high': 'High', 'guide.sev.medium': 'Medium', 'guide.sev.low': 'Low', 'guide.recommended': 'Top pick', 'guide.details': 'Show evidence & steps', 'guide.hideDetails': 'Hide evidence & steps',
        'guide.next': 'Next step', 'guide.history': 'History', 'guide.historyCount': 'History {n}', 'guide.historyEmpty': 'No past reviews yet', 'guide.viewingHistory': 'Viewing a past review', 'guide.backLatest': 'Back to latest review',
        'guide.justUpdated': 'Updated', 'guide.rolesOk': '{n}/5 roles done', 'guide.reviewCount': '{n} reviews', 'guide.roleDone': 'Completed', 'guide.roleFailed': 'Incomplete', 'guide.roleFindings': 'Findings', 'guide.roleProposals': 'Proposals',
        'guide.footer': 'Grounded in real check data + screenshots; hand an option to the agent and the director re-reviews automatically after it finishes.',
        'guide.noAgentTitle': 'No live agent in this session', 'guide.noAgentFallback': 'Moved to composer; send it to run the option',
        'guide.promptCopied': 'Copied', 'guide.focusTag': 'Focus',
        'tour.title': 'Xiaobao Game Engine · Live Studio', 'tour.sub': 'Preview · Region edit · Multi-agent director · Video review',
        'tour.intro': 'Everything lives in the right sidebar: watch the real game and edit exactly what you point at on the left; let the AI director panel decide what to build next on the right.',
        'tour.gotit': 'Get started', 'tour.shortcuts': 'Shortcuts', 'tour.featureList': 'Feature map',
        'tour.f1.t': 'Live preview', 'tour.f1.d': 'The real game (not a screenshot): HTML serves live source, Cocos loads the web build, and changes auto-refresh.', 'tour.f1.h': 'Header “Studio” → Game Preview',
        'tour.f2.t': 'Region editing', 'tour.f2.d': 'Click Select, hover to highlight, click a button or drag any region; it captures a crop + hit info so AI changes only that part.', 'tour.f2.h': 'Select → click / drag → describe',
        'tour.f3.t': 'AI quick edit', 'tour.f3.d': 'The coding model produces exact find/replace edits, backs up, runs full checks and rolls back on failure — no chat round needed.', 'tour.f3.h': 'Selection sheet → AI quick edit',
        'tour.f4.t': 'Multi-agent director', 'tour.f4.d': '5 roles (levels / systems / player / art / QA) + producer produce 3–5 options with evidence, steps and risk; auto-reviews after builds, checks and edits.', 'tour.f4.h': 'AI Director → option card → Apply & run',
        'tour.f5.t': 'Demo video', 'tour.f5.d': 'Record 5 / 8 / 12s of real gameplay; auto-convert to MP4, GIF, poster and a 3×2 storyboard ready to share.', 'tour.f5.h': 'Record → auto demo → video window',
        'tour.f6.t': 'AI review', 'tour.f6.d': 'Multimodal AI inspects poster + storyboard + GIF keyframes + check data for a score, verdict and evidence-backed issues.', 'tour.f6.h': 'Video window → AI review',
        'tour.sc1': 'Fullscreen / restore right sidebar', 'tour.sc2': 'Split panes', 'tour.sc3': 'Toggle right sidebar', 'tour.sc4': 'Exit select / close overlay', 'tour.sc5': 'Send selection to AI',
        'tour.note': 'Tip: press ⌥⌘↩ to fullscreen the right sidebar for landscape games. Runtime data lives in .xiaobao/ and videos/ without touching source.',
        'tour.refresh': 'Reload UI (load latest plugin)', 'tour.version': 'Xiaobao Game Engine v4.0.0 · Original Game Studio · WebGL 3D · AI Guide 2.0',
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
      target: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z', 'M12 1.5v2.5', 'M12 20v2.5', 'M1.5 12H4', 'M20 12h2.5'],
      play: ['M7 4.5v15l12-7.5-12-7.5Z'],
      pause: ['M8 5v14', 'M16 5v14'],
      stop: ['M6 6h12v12H6z'],
      refresh: ['M20 11a8 8 0 0 0-14.9-3', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.9 3', 'M20 20v-4h-4'],
      hammer: ['M14.5 5.5l4 4', 'M3 21l7.5-7.5', 'M12.5 3.5l8 8-3 3-8-8 3-3Z'],
      video: ['M4 6h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z', 'M17 10l5-3v10l-5-3'],
      film: ['M3 4h18v16H3z', 'M7 4v16', 'M17 4v16', 'M3 9h4', 'M3 15h4', 'M17 9h4', 'M17 15h4'],
      x: ['M6 6l12 12', 'M18 6L6 18'],
      copy: ['M9 9h10v10H9z', 'M5 15V5h10'],
      send: ['M21 3L10 14', 'M21 3l-7 18-4-7-7-4 18-7Z'],
      wand: ['M15 4V2', 'M15 10V8', 'M11 6H9', 'M21 6h-2', 'M18.5 3.5l-1 1', 'M18.5 8.5l-1-1', 'M11.5 3.5l1 1', 'M3 21L14 10l-2-2L3 21Z'],
      wandSpark: ['M4 20L15 9', 'M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z', 'M19 12l.7 1.3L21 14l-1.3.7L19 16l-.7-1.3L17 14l1.3-.7L19 12Z'],
      check: ['M4 12.5l5 5L20 6.5'],
      checkCircle: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M8 12.2l2.7 2.7L16 9.4'],
      alert: ['M12 3L2 21h20L12 3Z', 'M12 10v4', 'M12 17.5h.01'],
      alertCircle: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 8v4.5', 'M12 16h.01'],
      star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z'],
      loader: ['M12 3a9 9 0 1 0 9 9'],
      external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 13v6H5V6h6'],
      chevronDown: ['M6 9l6 6 6-6'],
      chevronRight: ['M9 6l6 6-6 6'],
      arrowRight: ['M4 12h16', 'M14 6l6 6-6 6'],
      arrowLeft: ['M20 12H4', 'M10 6l-6 6 6 6'],
      info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 11v6', 'M12 7.5h.01'],
      clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 7v5l3 2'],
      users: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.2a3.5 3.5 0 0 1 0 6.6', 'M18 14.3a6.5 6.5 0 0 1 3.5 5.7'],
      image: ['M3 5h18v14H3z', 'M3 16l5-5 4 4 3-3 6 6', 'M8.5 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z'],
      more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
      book: ['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z', 'M19 17H6a2 2 0 0 0-2 2', 'M8 7h7', 'M8 11h7'],
      history: ['M3.5 12a8.5 8.5 0 1 0 2.6-6.1', 'M3 4.5V9h4.5', 'M12 8v4.4l2.8 1.8'],
      layers: ['M12 3l9 5-9 5-9-5 9-5Z', 'M3 13l9 5 9-5', 'M3 17l9 5 9-5'],
      sliders: ['M4 7h9', 'M17 7h3', 'M4 12h3', 'M11 12h9', 'M4 17h11', 'M19 17h1', 'M15 5v4', 'M7 10v4', 'M17 15v4'],
      heart: ['M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 7a4 4 0 0 1 7 3.4C19 15.6 12 20 12 20Z'],
      palette: ['M12 3a9 9 0 1 0 0 18h1.6a1.9 1.9 0 0 0 0-3.8H12a2 2 0 0 1 0-4h4a5 5 0 0 0 5-5c0-2.9-4-5.2-9-5.2Z', 'M7.5 10.5h.01', 'M10 7h.01', 'M14.5 6.8h.01'],
      shield: ['M12 3l7 3v5c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V6l7-3Z', 'M9 12l2.2 2.2L15.2 10'],
      lightbulb: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-4 10.5c.8.7 1.5 1.5 1.5 2.5h5c0-1 .7-1.8 1.5-2.5A6 6 0 0 0 12 3Z'],
      box: ['M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z', 'M12 12l8-4.5', 'M12 12L4 7.5', 'M12 12v9'],
      code: ['M8 8l-4 4 4 4', 'M16 8l4 4-4 4', 'M13.5 5l-3 14'],
      search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M21 21l-4.3-4.3'],
      expand: ['M8 3H5a2 2 0 0 0-2 2v3', 'M16 3h3a2 2 0 0 1 2 2v3', 'M8 21H5a2 2 0 0 1-2-2v-3', 'M16 21h3a2 2 0 0 0 2-2v-3'],
      minimize: ['M4 9h5V4', 'M20 9h-5V4', 'M4 15h5v5', 'M20 15h-5v5'],
      minusCircle: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M8 12h8'],
      helpCircle: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M9.6 9.2a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.8', 'M12 17h.01'],
      text: ['M5 6h14', 'M12 6v12', 'M9 18h6'],
      download: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 21h16'],
      scan: ['M4 8V5a1 1 0 0 1 1-1h3', 'M16 4h3a1 1 0 0 1 1 1v3', 'M20 16v3a1 1 0 0 1-1 1h-3', 'M8 20H5a1 1 0 0 1-1-1v-3', 'M7 12h10'],
      monitor: ['M3 4h18v12H3z', 'M8 20h8', 'M12 16v4'],
      rocket: ['M12 3c3.5 2 5.5 5.3 5.5 9.2L15 16H9l-2.5-3.8C6.5 8.3 8.5 5 12 3Z', 'M9 16l-2 4 4-2', 'M15 16l2 4-4-2', 'M12 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z'],
    };
    function Icon({ name, size = 14, spin, style, strokeWidth }) {
      const p = ICON_PATHS[name] || ICON_PATHS.info;
      const cls = 'xb-icon' + (spin ? ' xb-spin' : '');
      return h('svg', { className: cls, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: strokeWidth || 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style }, p.map((d, i) => h('path', { key: i, d })));
    }

    /* ============================== 品牌标识 / 小型基础组件 ============================== */
    /* 小宝 · 星核小宝（v2.6）：与 icon.svg 同稿（透明 36×36 图标，装进品牌小底板） */
    const BRAND_ICON_SVG = "<!-- 星核小宝 · 小宝游戏引擎品牌图标 v2.6\n     卷毛是星云，星环是工作台，掌心的星核是正在诞生的世界。 -->\n<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"36\" height=\"36\" viewBox=\"0 0 36 36\" role=\"img\" aria-label=\"小宝游戏引擎 · 星核小宝\">\n\n  <defs>\n    <linearGradient id=\"a-head\" x1=\".16\" y1=\".03\" x2=\".82\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#FFE9C4\"/>\n      <stop offset=\".28\" stop-color=\"#FDD59E\"/>\n      <stop offset=\".58\" stop-color=\"#F0B778\"/>\n      <stop offset=\".82\" stop-color=\"#D99A5C\"/>\n      <stop offset=\"1\" stop-color=\"#BC7B46\"/>\n    </linearGradient>\n    <linearGradient id=\"a-ear\" x1=\".25\" y1=\"0\" x2=\".7\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#FAD39D\"/>\n      <stop offset=\".42\" stop-color=\"#EDB57C\"/>\n      <stop offset=\".78\" stop-color=\"#D7975C\"/>\n      <stop offset=\"1\" stop-color=\"#BA7C49\"/>\n    </linearGradient>\n    <linearGradient id=\"a-ear-in\" x1=\".2\" y1=\"0\" x2=\".8\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#B97142\" stop-opacity=\"0\"/>\n      <stop offset=\"1\" stop-color=\"#9C5C32\" stop-opacity=\".34\"/>\n    </linearGradient>\n    <radialGradient id=\"a-muzzle\" cx=\".48\" cy=\".34\" r=\".82\">\n      <stop offset=\"0\" stop-color=\"#FFFCF1\"/>\n      <stop offset=\".58\" stop-color=\"#FFF3D8\"/>\n      <stop offset=\"1\" stop-color=\"#F6DBA9\"/>\n    </radialGradient>\n    <radialGradient id=\"a-eye\" cx=\".45\" cy=\".3\" r=\".85\">\n      <stop offset=\"0\" stop-color=\"#4A2A1B\"/>\n      <stop offset=\".55\" stop-color=\"#2B170F\"/>\n      <stop offset=\"1\" stop-color=\"#120907\"/>\n    </radialGradient>\n    <linearGradient id=\"a-eye-amber\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#D69456\" stop-opacity=\"0\"/>\n      <stop offset=\"1\" stop-color=\"#C07838\" stop-opacity=\".95\"/>\n    </linearGradient>\n    <radialGradient id=\"a-nose\" cx=\".36\" cy=\".25\" r=\".9\">\n      <stop offset=\"0\" stop-color=\"#6C4A3C\"/>\n      <stop offset=\".38\" stop-color=\"#3D241C\"/>\n      <stop offset=\"1\" stop-color=\"#1B0E0B\"/>\n    </radialGradient>\n    <linearGradient id=\"a-tongue\" x1=\".32\" y1=\"0\" x2=\".68\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#FFC0BA\"/>\n      <stop offset=\".45\" stop-color=\"#F58C96\"/>\n      <stop offset=\"1\" stop-color=\"#D45D74\"/>\n    </linearGradient>\n    <linearGradient id=\"a-sweater-fill\" x1=\".15\" y1=\"0\" x2=\".8\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#F8EDD0\"/>\n      <stop offset=\".55\" stop-color=\"#EDDCB4\"/>\n      <stop offset=\"1\" stop-color=\"#C9B183\"/>\n    </linearGradient>\n    <linearGradient id=\"a-stripe\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#2E3C63\"/>\n      <stop offset=\".55\" stop-color=\"#1D2949\"/>\n      <stop offset=\"1\" stop-color=\"#131C34\"/>\n    </linearGradient>\n    <linearGradient id=\"a-paw\" x1=\".25\" y1=\"0\" x2=\".75\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#FFF8E5\"/>\n      <stop offset=\".55\" stop-color=\"#FFEAC4\"/>\n      <stop offset=\"1\" stop-color=\"#E9BF88\"/>\n    </linearGradient>\n    <linearGradient id=\"a-orbit-line\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">\n      <stop offset=\"0\" stop-color=\"#6FE9FF\"/>\n      <stop offset=\".32\" stop-color=\"#A99BFF\"/>\n      <stop offset=\".62\" stop-color=\"#FFE5AE\"/>\n      <stop offset=\"1\" stop-color=\"#FFB54A\"/>\n    </linearGradient>\n    <linearGradient id=\"a-star-gold\" x1=\".1\" y1=\"0\" x2=\".9\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#FFF8CD\"/>\n      <stop offset=\".4\" stop-color=\"#FFE58C\"/>\n      <stop offset=\".75\" stop-color=\"#FFC049\"/>\n      <stop offset=\"1\" stop-color=\"#E99125\"/>\n    </linearGradient>\n    <radialGradient id=\"a-star-glow\" cx=\".5\" cy=\".5\" r=\".5\">\n      <stop offset=\"0\" stop-color=\"#FFE8A4\" stop-opacity=\".85\"/>\n      <stop offset=\".45\" stop-color=\"#FFCF6C\" stop-opacity=\".28\"/>\n      <stop offset=\"1\" stop-color=\"#FFCF6C\" stop-opacity=\"0\"/>\n    </radialGradient>\n    <radialGradient id=\"a-core-rim\" cx=\".35\" cy=\".28\" r=\".85\">\n      <stop offset=\"0\" stop-color=\"#FFF6C7\"/>\n      <stop offset=\".42\" stop-color=\"#FFD573\"/>\n      <stop offset=\".78\" stop-color=\"#E79B2E\"/>\n      <stop offset=\"1\" stop-color=\"#9F5A1A\"/>\n    </radialGradient>\n    <radialGradient id=\"a-core\" cx=\".48\" cy=\".42\" r=\".65\">\n      <stop offset=\"0\" stop-color=\"#8C74FF\"/>\n      <stop offset=\".32\" stop-color=\"#4C3CB8\"/>\n      <stop offset=\".7\" stop-color=\"#211C5A\"/>\n      <stop offset=\"1\" stop-color=\"#100F2F\"/>\n    </radialGradient>\n    <radialGradient id=\"a-core-glow\" cx=\".5\" cy=\".5\" r=\".5\">\n      <stop offset=\"0\" stop-color=\"#FFE39B\" stop-opacity=\".8\"/>\n      <stop offset=\".42\" stop-color=\"#FFC96C\" stop-opacity=\".36\"/>\n      <stop offset=\"1\" stop-color=\"#FFC96C\" stop-opacity=\"0\"/>\n    </radialGradient>\n    <linearGradient id=\"a-core-ring-line\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">\n      <stop offset=\"0\" stop-color=\"#7CEBFF\"/>\n      <stop offset=\".4\" stop-color=\"#FFE7A4\"/>\n      <stop offset=\"1\" stop-color=\"#FFB241\"/>\n    </linearGradient>\n    <radialGradient id=\"a-cheek\" cx=\".5\" cy=\".5\" r=\".5\">\n      <stop offset=\"0\" stop-color=\"#F6A28A\" stop-opacity=\".55\"/>\n      <stop offset=\"1\" stop-color=\"#F6A28A\" stop-opacity=\"0\"/>\n    </radialGradient>\n    <linearGradient id=\"a-shine\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#FFFFFF\" stop-opacity=\".9\"/>\n      <stop offset=\"1\" stop-color=\"#FFF2C4\" stop-opacity=\".1\"/>\n    </linearGradient>\n    <clipPath id=\"a-hclip\"><path d=\"M18.0 4.3 C20.0 3.8 22.0 4.4 23.3 5.8 C25.5 5.5 27.6 7.0 28.2 9.2 C30.2 10.0 31.3 12.1 30.6 14.2 C31.4 15.8 30.8 18.0 29.4 18.8 C29.4 20.8 27.8 22.5 25.8 22.6 C24.9 24.6 22.5 25.4 20.6 24.6 C19.4 25.7 16.6 25.7 15.4 24.6 C13.5 25.4 11.1 24.6 10.2 22.6 C8.2 22.5 6.6 20.8 6.6 18.8 C5.2 18.0 4.6 15.8 5.4 14.2 C4.7 12.1 5.8 10.0 7.8 9.2 C8.4 7.0 10.5 5.5 12.7 5.8 C14.0 4.4 16.0 3.8 18.0 4.3 Z\"/></clipPath>\n    <clipPath id=\"a-bclip\"><path d=\"M12.4 24.5 C9.4 25.0 5.9 26.7 5.0 29.9 C4.5 32.0 4.8 33.9 6.2 34.6 C9.2 35.8 14.0 35.5 18.0 35.4 C22.0 35.5 26.8 35.8 29.8 34.6 C31.2 33.9 31.5 32.0 31.0 29.9 C30.1 26.7 26.6 25.0 23.6 24.5 C22.0 25.6 20.2 26.0 18.0 26.0 C15.8 26.0 14.0 25.6 12.4 24.5 Z\"/></clipPath>\n    <clipPath id=\"a-eye-clip\"><ellipse cx=\"13.55\" cy=\"15.2\" rx=\"2.32\" ry=\"2.46\"/></clipPath>\n    <clipPath id=\"a-eye-clip-r\"><ellipse cx=\"22.45\" cy=\"15.2\" rx=\"2.32\" ry=\"2.46\"/></clipPath>\n  </defs>\n\n\n  <g id=\"a-orbit\" transform=\"rotate(-10 18 10.9)\">\n    <ellipse cx=\"18\" cy=\"10.9\" rx=\"14.7\" ry=\"7.4\" fill=\"none\" stroke=\"url(#a-orbit-line)\" stroke-width=\"1.8\" opacity=\".2\"/>\n    <ellipse cx=\"18\" cy=\"10.9\" rx=\"14.7\" ry=\"7.4\" fill=\"none\" stroke=\"url(#a-orbit-line)\" stroke-width=\".64\" opacity=\".95\"/>\n    <ellipse cx=\"18\" cy=\"10.9\" rx=\"14.15\" ry=\"6.9\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\".24\" opacity=\".24\"/>\n  </g>\n\n\n  <!-- 头顶灵感星 -->\n  <g id=\"a-top-star\">\n    <circle cx=\"18\" cy=\"2.18\" r=\"1.9\" fill=\"url(#a-star-glow)\" opacity=\".9\"/>\n    <path d=\"M18.000 0.840 C18.251 1.724 18.456 1.929 19.340 2.180 C18.456 2.431 18.251 2.636 18.000 3.520 C17.749 2.636 17.544 2.431 16.660 2.180 C17.544 1.929 17.749 1.724 18.000 0.840 Z\" fill=\"url(#a-star-gold)\" stroke=\"#B06C20\" stroke-width=\".28\" stroke-linejoin=\"round\"/>\n    <path d=\"M18.000 1.660 C18.097 2.003 18.177 2.083 18.520 2.180 C18.177 2.277 18.097 2.357 18.000 2.700 C17.903 2.357 17.823 2.277 17.480 2.180 C17.823 2.083 17.903 2.003 18.000 1.660 Z\" fill=\"#FFFBE4\" opacity=\".9\"/>\n  </g>\n  <!-- 星环上的星屑 -->\n  <g id=\"a-ring-sparks\">\n    <path d=\"M28.100 3.070 C28.339 3.915 28.535 4.111 29.380 4.350 C28.535 4.589 28.339 4.785 28.100 5.630 C27.861 4.785 27.665 4.589 26.820 4.350 C27.665 4.111 27.861 3.915 28.100 3.070 Z\" fill=\"url(#a-star-gold)\" opacity=\".95\"/>\n    <path d=\"M7.400 4.250 C7.512 4.646 7.604 4.738 8.000 4.850 C7.604 4.962 7.512 5.054 7.400 5.450 C7.288 5.054 7.196 4.962 6.800 4.850 C7.196 4.738 7.288 4.646 7.400 4.250 Z\" fill=\"#9FF2FF\" opacity=\".9\"/>\n    <path d=\"M32.150 20.680 C32.285 21.155 32.395 21.265 32.870 21.400 C32.395 21.535 32.285 21.645 32.150 22.120 C32.015 21.645 31.905 21.535 31.430 21.400 C31.905 21.265 32.015 21.155 32.150 20.680 Z\" fill=\"#FFE7A6\" opacity=\".85\"/>\n    <circle cx=\"31.2\" cy=\"8.85\" r=\".32\" fill=\"#FFF4C7\"/>\n    <circle cx=\"4.4\" cy=\"20.0\" r=\".28\" fill=\"#9FF2FF\"/>\n    <circle cx=\"30.7\" cy=\"23.7\" r=\".26\" fill=\"#C3B2FF\"/>\n    <rect x=\"30.3\" y=\"12.3\" width=\"1.05\" height=\"1.05\" rx=\".22\" fill=\"#A6F4FF\" transform=\"rotate(18 30.8 12.8)\" opacity=\".9\"/>\n    <rect x=\"4.3\" y=\"16.2\" width=\".9\" height=\".9\" rx=\".2\" fill=\"#C8B6FF\" transform=\"rotate(-14 4.75 16.65)\" opacity=\".85\"/>\n  </g>\n\n\n  <g id=\"a-ear-l\">\n    <path d=\"M10.0 8.9 C8.6 7.4 5.7 8.1 4.6 10.5 C3.4 11.2 2.6 13.0 2.9 14.7 C2.0 16.3 2.3 18.5 3.6 19.7 C3.2 21.5 4.4 23.2 6.1 23.7 C6.8 24.9 8.7 25.2 9.9 24.3 C11.2 23.4 11.8 21.8 11.7 20.4 L12.0 14.1 C12.3 11.5 11.4 9.8 10.0 8.9 Z\" fill=\"url(#a-ear)\" stroke=\"#4A2A1B\" stroke-width=\".93\" stroke-linejoin=\"round\"/>\n    <path d=\"M10.2 10.7 C8.4 12.2 7.3 14.6 7.7 17.1 C8.0 19.4 9.4 21.7 11.0 22.9 C9.0 22.3 6.5 20.6 5.4 18.0 C4.4 15.6 5.0 12.6 7.0 10.9 C7.8 10.1 9.0 9.9 10.2 10.7 Z\" fill=\"url(#a-ear-in)\"/>\n    \n    <path d=\"M9.9 10.6 C7.5 11.8 5.5 14.2 5.2 16.9 C5.0 19.1 5.8 21.3 7.5 22.6\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".72\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M8.1 12.5 C6.7 13.9 6.0 15.8 6.2 17.6\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <path d=\"M6.4 18.8 C6.4 20.1 7.0 21.3 7.9 21.9\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <path d=\"M9.2 15.7 C8.4 16.7 8.1 18.1 8.4 19.2\" fill=\"none\" stroke=\"#B87945\" stroke-width=\".62\" stroke-linecap=\"round\" opacity=\".65\"/>\n    <path d=\"M7.3 14.0 C6.6 14.8 6.3 15.9 6.4 16.9\" fill=\"none\" stroke=\"#B87945\" stroke-width=\".5\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M9.1 19.8 C8.8 20.9 9.2 22.0 10.0 22.6\" fill=\"none\" stroke=\"#B87945\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".6\"/>\n    <path d=\"M10.2 11.0 C9.6 11.6 9.2 12.3 9.1 13.1\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".52\" stroke-linecap=\"round\" opacity=\".4\"/>\n\n  </g>\n  <g id=\"a-ear-r\" transform=\"translate(36 0) scale(-1 1)\">\n    <path d=\"M10.0 8.9 C8.6 7.4 5.7 8.1 4.6 10.5 C3.4 11.2 2.6 13.0 2.9 14.7 C2.0 16.3 2.3 18.5 3.6 19.7 C3.2 21.5 4.4 23.2 6.1 23.7 C6.8 24.9 8.7 25.2 9.9 24.3 C11.2 23.4 11.8 21.8 11.7 20.4 L12.0 14.1 C12.3 11.5 11.4 9.8 10.0 8.9 Z\" fill=\"url(#a-ear)\" stroke=\"#4A2A1B\" stroke-width=\".93\" stroke-linejoin=\"round\"/>\n    <path d=\"M10.2 10.7 C8.4 12.2 7.3 14.6 7.7 17.1 C8.0 19.4 9.4 21.7 11.0 22.9 C9.0 22.3 6.5 20.6 5.4 18.0 C4.4 15.6 5.0 12.6 7.0 10.9 C7.8 10.1 9.0 9.9 10.2 10.7 Z\" fill=\"url(#a-ear-in)\"/>\n    \n    <path d=\"M9.9 10.6 C7.5 11.8 5.5 14.2 5.2 16.9 C5.0 19.1 5.8 21.3 7.5 22.6\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".72\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M8.1 12.5 C6.7 13.9 6.0 15.8 6.2 17.6\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <path d=\"M6.4 18.8 C6.4 20.1 7.0 21.3 7.9 21.9\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <path d=\"M9.2 15.7 C8.4 16.7 8.1 18.1 8.4 19.2\" fill=\"none\" stroke=\"#B87945\" stroke-width=\".62\" stroke-linecap=\"round\" opacity=\".65\"/>\n    <path d=\"M7.3 14.0 C6.6 14.8 6.3 15.9 6.4 16.9\" fill=\"none\" stroke=\"#B87945\" stroke-width=\".5\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M9.1 19.8 C8.8 20.9 9.2 22.0 10.0 22.6\" fill=\"none\" stroke=\"#B87945\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".6\"/>\n    <path d=\"M10.2 11.0 C9.6 11.6 9.2 12.3 9.1 13.1\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".52\" stroke-linecap=\"round\" opacity=\".4\"/>\n\n  </g>\n\n\n  <g id=\"a-sweater\">\n    <path d=\"M12.4 24.5 C9.4 25.0 5.9 26.7 5.0 29.9 C4.5 32.0 4.8 33.9 6.2 34.6 C9.2 35.8 14.0 35.5 18.0 35.4 C22.0 35.5 26.8 35.8 29.8 34.6 C31.2 33.9 31.5 32.0 31.0 29.9 C30.1 26.7 26.6 25.0 23.6 24.5 C22.0 25.6 20.2 26.0 18.0 26.0 C15.8 26.0 14.0 25.6 12.4 24.5 Z\" fill=\"url(#a-sweater-fill)\" stroke=\"#3B2317\" stroke-width=\".9\" stroke-linejoin=\"round\"/>\n    <g clip-path=\"url(#a-bclip)\">\n      <!-- navy knit stripes -->\n      <path d=\"M4.5 28.15 C9.2 28.85 13.5 29.2 18 29.2 C22.5 29.2 26.8 28.85 31.5 28.15 L31.5 29.45 C26.8 30.15 22.5 30.5 18 30.5 C13.5 30.5 9.2 30.15 4.5 29.45 Z\" fill=\"url(#a-stripe)\"/>\n      <path d=\"M4.5 31.25 C9.2 31.95 13.5 32.3 18 32.3 C22.5 32.3 26.8 31.95 31.5 31.25 L31.5 32.55 C26.8 33.25 22.5 33.6 18 33.6 C13.5 33.6 9.2 33.25 4.5 32.55 Z\" fill=\"url(#a-stripe)\"/>\n      <path d=\"M4.5 34.25 C9.2 34.95 13.5 35.3 18 35.3 C22.5 35.3 26.8 34.95 31.5 34.25 L31.5 35.5 L4.5 35.5 Z\" fill=\"url(#a-stripe)\"/>\n      <!-- knit ribs / sheen -->\n      <path d=\"M6.0 29.8 C10.2 30.45 14.1 30.72 18 30.72 C21.9 30.72 25.8 30.45 30.0 29.8\" fill=\"none\" stroke=\"#6577A9\" stroke-width=\".3\" opacity=\".55\"/>\n      <path d=\"M5.8 32.85 C10.1 33.45 14.1 33.78 18 33.78 C21.9 33.78 25.9 33.45 30.2 32.85\" fill=\"none\" stroke=\"#6577A9\" stroke-width=\".3\" opacity=\".5\"/>\n      <path d=\"M7.0 30.9 C10.5 31.4 14.2 31.55 18 31.55 C21.8 31.55 25.5 31.4 29.0 30.9\" fill=\"none\" stroke=\"#0B1224\" stroke-width=\".3\" opacity=\".45\"/>\n      <!-- vertical knit stitches -->\n      <g stroke=\"#FFFFFF\" stroke-width=\".22\" opacity=\".12\">\n        <path d=\"M7.0 26.6 V35\"/><path d=\"M9.0 25.8 V35\"/><path d=\"M11.0 25.4 V35\"/><path d=\"M13.0 25.2 V35\"/><path d=\"M15.0 25.1 V35\"/><path d=\"M17.0 25.1 V35\"/><path d=\"M19.0 25.1 V35\"/><path d=\"M21.0 25.2 V35\"/><path d=\"M23.0 25.4 V35\"/><path d=\"M25.0 25.8 V35\"/><path d=\"M27.0 26.6 V35\"/><path d=\"M29.0 27.8 V35\"/>\n      </g>\n      <!-- shoulder shading -->\n      <path d=\"M5.0 27.5 C8.0 25.8 10.3 24.8 12.4 24.3 C10.3 26.2 8.3 27.6 6.0 29.0 Z\" fill=\"#7A5A2C\" opacity=\".18\"/>\n    </g>\n    <!-- ribbed collar -->\n    <path d=\"M11.3 24.5 C12.7 26.1 15.3 26.9 18 26.9 C20.7 26.9 23.3 26.1 24.7 24.5 C25.4 25.0 25.8 25.8 25.8 26.6 C23.9 28.5 21.3 29.4 18 29.4 C14.7 29.4 12.1 28.5 10.2 26.6 C10.2 25.8 10.6 25.0 11.3 24.5 Z\" fill=\"#EFDFC0\" stroke=\"#3B2317\" stroke-width=\".72\" stroke-linejoin=\"round\"/>\n    <g stroke=\"#B59B6D\" stroke-width=\".36\" opacity=\".75\">\n      <path d=\"M12.7 25.5 L13.8 27.9\"/><path d=\"M14.6 26.2 L15.3 28.7\"/><path d=\"M16.4 26.6 L16.6 29.2\"/><path d=\"M18.0 26.8 V29.4\"/><path d=\"M19.6 26.6 L19.4 29.2\"/><path d=\"M21.4 26.2 L20.7 28.7\"/><path d=\"M23.3 25.5 L22.2 27.9\"/>\n    </g>\n  </g>\n\n\n  <g id=\"a-head-base\">\n    <path d=\"M18.0 4.3 C20.0 3.8 22.0 4.4 23.3 5.8 C25.5 5.5 27.6 7.0 28.2 9.2 C30.2 10.0 31.3 12.1 30.6 14.2 C31.4 15.8 30.8 18.0 29.4 18.8 C29.4 20.8 27.8 22.5 25.8 22.6 C24.9 24.6 22.5 25.4 20.6 24.6 C19.4 25.7 16.6 25.7 15.4 24.6 C13.5 25.4 11.1 24.6 10.2 22.6 C8.2 22.5 6.6 20.8 6.6 18.8 C5.2 18.0 4.6 15.8 5.4 14.2 C4.7 12.1 5.8 10.0 7.8 9.2 C8.4 7.0 10.5 5.5 12.7 5.8 C14.0 4.4 16.0 3.8 18.0 4.3 Z\" fill=\"url(#a-head)\" stroke=\"#4A2A1B\" stroke-width=\".93\" stroke-linejoin=\"round\"/>\n    <!-- top rim light -->\n    <path d=\"M8.5 10.0 C10.5 6.5 14.5 4.6 18.0 4.7 C21.0 4.5 24.6 5.8 26.7 8.3\" fill=\"none\" stroke=\"#FFF0D2\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <!-- inner fur texture, clipped -->\n    <g clip-path=\"url(#a-hclip)\">\n      <path d=\"M8.4 11.0 C10.0 7.7 12.9 5.7 16.1 4.9\" fill=\"none\" stroke=\"#CEF8FF\" stroke-width=\".56\" stroke-linecap=\"round\" opacity=\".45\"/>\n      \n    <!-- 头顶卷毛：像一团星云 -->\n    <path d=\"M13.2 8.0 C14.2 6.7 15.9 6.2 17.2 6.7 C18.2 7.1 18.7 8.0 18.5 8.9\" fill=\"none\" stroke=\"#FFF1CF\" stroke-width=\".86\" stroke-linecap=\"round\" opacity=\".72\"/>\n    <path d=\"M16.2 7.0 C17.2 6.1 18.9 6.2 19.8 7.2 C20.5 8.0 20.3 9.0 19.5 9.6\" fill=\"none\" stroke=\"#FFF4D7\" stroke-width=\".78\" stroke-linecap=\"round\" opacity=\".66\"/>\n    <path d=\"M20.6 6.4 C22.1 6.6 23.4 7.4 24.2 8.6\" fill=\"none\" stroke=\"#FFF1CF\" stroke-width=\".8\" stroke-linecap=\"round\" opacity=\".64\"/>\n    <path d=\"M10.6 9.4 C11.2 8.2 12.3 7.5 13.6 7.5\" fill=\"none\" stroke=\"#FFF1CF\" stroke-width=\".75\" stroke-linecap=\"round\" opacity=\".58\"/>\n    <path d=\"M24.3 7.3 C25.5 7.9 26.3 8.8 26.7 9.9\" fill=\"none\" stroke=\"#FFF1CF\" stroke-width=\".72\" stroke-linecap=\"round\" opacity=\".58\"/>\n    <path d=\"M10.2 12.1 C10.5 10.9 11.2 10.0 12.3 9.5\" fill=\"none\" stroke=\"#FFEEC9\" stroke-width=\".72\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M25.8 12.2 C25.6 11.0 25.0 10.1 24.0 9.6\" fill=\"none\" stroke=\"#FFEEC9\" stroke-width=\".72\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M14.6 10.7 C15.0 9.8 15.8 9.3 16.8 9.3\" fill=\"none\" stroke=\"#FFE9C0\" stroke-width=\".68\" stroke-linecap=\"round\" opacity=\".6\"/>\n    <path d=\"M20.4 10.5 C20.9 9.6 21.8 9.2 22.8 9.5\" fill=\"none\" stroke=\"#FFE9C0\" stroke-width=\".68\" stroke-linecap=\"round\" opacity=\".6\"/>\n    <path d=\"M18.0 10.2 C18.6 9.5 19.5 9.4 20.2 9.8\" fill=\"none\" stroke=\"#FFE9C0\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".58\"/>\n    <path d=\"M12.3 13.2 C12.7 12.2 13.4 11.4 14.5 11.0\" fill=\"none\" stroke=\"#FFE4B7\" stroke-width=\".66\" stroke-linecap=\"round\" opacity=\".56\"/>\n    <path d=\"M23.5 13.2 C23.2 12.2 22.5 11.4 21.4 11.0\" fill=\"none\" stroke=\"#FFE4B7\" stroke-width=\".66\" stroke-linecap=\"round\" opacity=\".56\"/>\n    <!-- 两颊卷毛 -->\n    <path d=\"M7.3 13.9 C7.0 12.8 7.4 11.9 8.2 11.3\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".64\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M28.6 14.0 C28.9 13.1 28.7 12.2 28.0 11.6\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".64\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M6.9 17.2 C7.0 16.2 7.5 15.4 8.4 15.0\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".62\" stroke-linecap=\"round\" opacity=\".52\"/>\n    <path d=\"M29.0 17.3 C28.9 16.2 28.4 15.5 27.5 15.1\" fill=\"none\" stroke=\"#FFE5BC\" stroke-width=\".62\" stroke-linecap=\"round\" opacity=\".52\"/>\n    <path d=\"M8.3 20.0 C8.2 19.0 8.6 18.2 9.4 17.8\" fill=\"none\" stroke=\"#FFE3B5\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".5\"/>\n    <path d=\"M27.6 20.1 C27.7 19.0 27.3 18.3 26.5 17.9\" fill=\"none\" stroke=\"#FFE3B5\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".5\"/>\n    <path d=\"M10.8 22.3 C10.5 21.3 10.8 20.4 11.5 19.8\" fill=\"none\" stroke=\"#FFE3B5\" stroke-width=\".58\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <path d=\"M25.1 22.3 C25.4 21.3 25.1 20.4 24.4 19.9\" fill=\"none\" stroke=\"#FFE3B5\" stroke-width=\".58\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <!-- 暗部卷毛 -->\n    <path d=\"M13.0 12.6 C13.6 11.8 14.5 11.4 15.5 11.3\" fill=\"none\" stroke=\"#C68A54\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M22.7 12.6 C22.1 11.8 21.2 11.4 20.2 11.3\" fill=\"none\" stroke=\"#C68A54\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".55\"/>\n    <path d=\"M7.9 18.9 C7.8 19.8 8.2 20.7 8.9 21.3\" fill=\"none\" stroke=\"#A96C3C\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".5\"/>\n    <path d=\"M28.0 18.9 C28.1 19.8 27.8 20.7 27.0 21.2\" fill=\"none\" stroke=\"#A96C3C\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".5\"/>\n    <path d=\"M11.3 10.9 C11.0 11.8 11.0 12.7 11.4 13.6\" fill=\"none\" stroke=\"#C68A54\" stroke-width=\".5\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <path d=\"M24.7 10.8 C25.0 11.7 25.0 12.6 24.6 13.5\" fill=\"none\" stroke=\"#C68A54\" stroke-width=\".5\" stroke-linecap=\"round\" opacity=\".45\"/>\n    <!-- 额前刘海 -->\n    <path d=\"M14.2 12.7 C14.7 12.1 15.5 11.9 16.2 12.1\" fill=\"none\" stroke=\"#FFF0CD\" stroke-width=\".78\" stroke-linecap=\"round\" opacity=\".8\"/>\n    <path d=\"M21.9 12.6 C21.3 12.0 20.5 11.8 19.8 12.0\" fill=\"none\" stroke=\"#FFF0CD\" stroke-width=\".78\" stroke-linecap=\"round\" opacity=\".8\"/>\n    <path d=\"M17.5 11.8 C18.1 11.2 18.8 11.1 19.4 11.4\" fill=\"none\" stroke=\"#FFEDC4\" stroke-width=\".7\" stroke-linecap=\"round\" opacity=\".7\"/>\n\n      <g id=\"a-fur-stars\">\n        <path d=\"M14.100 8.260 C14.182 8.550 14.250 8.618 14.540 8.700 C14.250 8.782 14.182 8.850 14.100 9.140 C14.018 8.850 13.950 8.782 13.660 8.700 C13.950 8.618 14.018 8.550 14.100 8.260 Z\" fill=\"#FFF3C0\" opacity=\".95\"/>\n        <path d=\"M22.400 7.840 C22.467 8.078 22.522 8.133 22.760 8.200 C22.522 8.267 22.467 8.322 22.400 8.560 C22.333 8.322 22.278 8.267 22.040 8.200 C22.278 8.133 22.333 8.078 22.400 7.840 Z\" fill=\"#FFE7A2\" opacity=\".9\"/>\n        <circle cx=\"10.9\" cy=\"10.8\" r=\".25\" fill=\"#BDF6FF\" opacity=\".9\"/>\n        <circle cx=\"25.1\" cy=\"10.4\" r=\".22\" fill=\"#FFE7A2\" opacity=\".9\"/>\n        <path d=\"M18.900 10.170 C18.962 10.388 19.012 10.438 19.230 10.500 C19.012 10.562 18.962 10.612 18.900 10.830 C18.838 10.612 18.788 10.562 18.570 10.500 C18.788 10.438 18.838 10.388 18.900 10.170 Z\" fill=\"#FFF6CD\" opacity=\".92\"/>\n        <circle cx=\"9.0\" cy=\"15.9\" r=\".21\" fill=\"#FFE6A0\" opacity=\".8\"/>\n        <circle cx=\"27.1\" cy=\"16.1\" r=\".19\" fill=\"#BDF6FF\" opacity=\".8\"/>\n        <circle cx=\"20.8\" cy=\"6.9\" r=\".2\" fill=\"#FFF0B8\" opacity=\".8\"/>\n      </g>\n      <!-- side shadow -->\n      <path d=\"M4.8 16.2 C6.5 20.6 10.0 23.7 14.0 25.2 L12.0 26.0 L5.5 22.0 Z\" fill=\"#B26F3C\" opacity=\".26\"/>\n      <path d=\"M31.2 16.0 C29.6 20.5 26.0 23.7 22.0 25.2 L24.0 26.0 L30.5 22.0 Z\" fill=\"#B26F3C\" opacity=\".24\"/>\n    </g>\n  </g>\n\n  <!-- soft face shading -->\n  <path d=\"M8.1 19.0 C9.0 22.4 12.2 24.9 16.4 25.4\" fill=\"none\" stroke=\"#B87845\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".42\"/>\n  <path d=\"M27.9 19.0 C27.0 22.4 23.8 24.9 19.6 25.4\" fill=\"none\" stroke=\"#B87845\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".42\"/>\n\n  <!-- cheek blush -->\n  <ellipse cx=\"10.6\" cy=\"20.1\" rx=\"2.2\" ry=\"1.45\" fill=\"url(#a-cheek)\"/>\n  <ellipse cx=\"25.4\" cy=\"20.1\" rx=\"2.2\" ry=\"1.45\" fill=\"url(#a-cheek)\"/>\n\n  <!-- muzzle -->\n  <path d=\"M18 17.1 C21.3 17.0 24.2 18.4 24.8 20.6 C25.2 22.9 22.7 24.8 18 25.1 C13.3 24.8 10.8 22.9 11.2 20.6 C11.8 18.4 14.7 17.0 18 17.1 Z\" fill=\"url(#a-muzzle)\"/>\n  <path d=\"M13.1 18.3 C14.0 17.5 15.5 17.1 17.1 17.1\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".6\"/>\n  <!-- muzzle edge fluff -->\n  <path d=\"M11.7 20.4 C11.9 22.4 13.5 23.9 15.6 24.5\" fill=\"none\" stroke=\"#D4A16A\" stroke-width=\".46\" stroke-linecap=\"round\" opacity=\".42\"/>\n  <path d=\"M24.3 20.4 C24.1 22.4 22.5 23.9 20.4 24.5\" fill=\"none\" stroke=\"#D4A16A\" stroke-width=\".46\" stroke-linecap=\"round\" opacity=\".42\"/>\n\n  <!-- eye shadows / sockets -->\n  <ellipse cx=\"13.55\" cy=\"15.1\" rx=\"3.0\" ry=\"3.1\" fill=\"#8F572C\" opacity=\".23\"/>\n  <ellipse cx=\"22.45\" cy=\"15.1\" rx=\"3.0\" ry=\"3.1\" fill=\"#8F572C\" opacity=\".23\"/>\n\n  <!-- eyebrows (fur) -->\n  <path d=\"M10.6 12.6 C11.5 11.7 13.0 11.3 14.5 11.6\" fill=\"none\" stroke=\"#FFEAC0\" stroke-width=\".85\" stroke-linecap=\"round\" opacity=\".92\"/>\n  <path d=\"M25.4 12.6 C24.5 11.7 23.0 11.3 21.5 11.6\" fill=\"none\" stroke=\"#FFEAC0\" stroke-width=\".85\" stroke-linecap=\"round\" opacity=\".92\"/>\n\n  <!-- eyes -->\n  <g id=\"a-eye-l\">\n    <ellipse cx=\"13.55\" cy=\"15.2\" rx=\"2.45\" ry=\"2.62\" fill=\"url(#a-eye)\" stroke=\"#371C12\" stroke-width=\".42\"/>\n    <g clip-path=\"url(#a-eye-clip)\">\n      <rect x=\"10.8\" y=\"15.0\" width=\"5.5\" height=\"3.2\" fill=\"url(#a-eye-amber)\" opacity=\".8\"/>\n      <ellipse cx=\"13.55\" cy=\"15.05\" rx=\"1.55\" ry=\"1.72\" fill=\"#160B08\"/>\n      <path d=\"M11.4 14.2 C11.9 13.0 13.2 12.6 14.4 12.9\" fill=\"none\" stroke=\"#8F6C57\" stroke-width=\".38\" stroke-linecap=\"round\" opacity=\".65\"/>\n    </g>\n    <circle cx=\"12.72\" cy=\"14.1\" r=\".68\" fill=\"#FFFDF4\"/>\n    <circle cx=\"12.94\" cy=\"14.34\" r=\".3\" fill=\"#FFFFFF\" opacity=\".9\"/>\n    <circle cx=\"14.38\" cy=\"16.42\" r=\".26\" fill=\"#FFE6B8\" opacity=\".9\"/>\n    <path d=\"M14.680 14.060 C14.777 14.403 14.857 14.483 15.200 14.580 C14.857 14.677 14.777 14.757 14.680 15.100 C14.583 14.757 14.503 14.677 14.160 14.580 C14.503 14.483 14.583 14.403 14.680 14.060 Z\" fill=\"#FFFFFF\" opacity=\".92\"/>\n    <path d=\"M11.35 16.9 C11.8 17.67 12.65 18.03 13.5 17.97\" fill=\"none\" stroke=\"#FFCE87\" stroke-width=\".34\" stroke-linecap=\"round\" opacity=\".55\"/>\n  </g>\n  <g id=\"a-eye-r\">\n    <ellipse cx=\"22.45\" cy=\"15.2\" rx=\"2.45\" ry=\"2.62\" fill=\"url(#a-eye)\" stroke=\"#371C12\" stroke-width=\".42\"/>\n    <g clip-path=\"url(#a-eye-clip-r)\">\n      <rect x=\"19.7\" y=\"15.0\" width=\"5.5\" height=\"3.2\" fill=\"url(#a-eye-amber)\" opacity=\".8\"/>\n      <ellipse cx=\"22.45\" cy=\"15.05\" rx=\"1.55\" ry=\"1.72\" fill=\"#160B08\"/>\n      <path d=\"M20.3 14.2 C20.8 13.0 22.1 12.6 23.3 12.9\" fill=\"none\" stroke=\"#8F6C57\" stroke-width=\".38\" stroke-linecap=\"round\" opacity=\".65\"/>\n    </g>\n    <circle cx=\"21.62\" cy=\"14.1\" r=\".68\" fill=\"#FFFDF4\"/>\n    <circle cx=\"21.84\" cy=\"14.34\" r=\".3\" fill=\"#FFFFFF\" opacity=\".9\"/>\n    <circle cx=\"23.28\" cy=\"16.42\" r=\".26\" fill=\"#FFE6B8\" opacity=\".9\"/>\n    <path d=\"M23.580 14.060 C23.677 14.403 23.757 14.483 24.100 14.580 C23.757 14.677 23.677 14.757 23.580 15.100 C23.483 14.757 23.403 14.677 23.060 14.580 C23.403 14.483 23.483 14.403 23.580 14.060 Z\" fill=\"#FFFFFF\" opacity=\".92\"/>\n    <path d=\"M20.25 16.9 C20.7 17.67 21.55 18.03 22.4 17.97\" fill=\"none\" stroke=\"#FFCE87\" stroke-width=\".34\" stroke-linecap=\"round\" opacity=\".55\"/>\n  </g>\n  <!-- soft fringe locks over brows (light, not hiding eyes) -->\n  <path d=\"M11.2 12.0 C12.1 11.6 13.1 11.5 14.0 11.8\" fill=\"none\" stroke=\"#FFE7B9\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".6\"/>\n  <path d=\"M24.8 12.0 C23.9 11.6 22.9 11.5 22.0 11.8\" fill=\"none\" stroke=\"#FFE7B9\" stroke-width=\".6\" stroke-linecap=\"round\" opacity=\".6\"/>\n\n  <!-- nose -->\n  <path d=\"M16.35 18.8 C16.3 17.6 17.2 17.05 18 17.05 C18.8 17.05 19.7 17.6 19.65 18.8 C19.6 19.8 18.85 20.35 18 20.35 C17.15 20.35 16.4 19.8 16.35 18.8 Z\" fill=\"url(#a-nose)\" stroke=\"#20100C\" stroke-width=\".45\"/>\n  <ellipse cx=\"17.25\" cy=\"17.95\" rx=\".62\" ry=\".36\" fill=\"#D6B8A5\" opacity=\".52\" transform=\"rotate(-18 17.25 17.95)\"/>\n  <path d=\"M16.65 19.3 C16.95 19.5 17.35 19.54 17.66 19.42\" fill=\"none\" stroke=\"#140A08\" stroke-width=\".36\" stroke-linecap=\"round\" opacity=\".9\"/>\n  <path d=\"M18.5 19.44 C18.82 19.4 19.1 19.3 19.32 19.14\" fill=\"none\" stroke=\"#140A08\" stroke-width=\".32\" stroke-linecap=\"round\" opacity=\".88\"/>\n\n  <!-- mouth shadow & tongue -->\n  <path d=\"M15.1 21.15 C15.75 22.2 16.8 22.72 18 22.72 C19.2 22.72 20.25 22.2 20.9 21.15 C20.15 21.65 19.19 21.93 18 21.93 C16.81 21.93 15.85 21.65 15.1 21.15 Z\" fill=\"#3F2018\" opacity=\".92\"/>\n  <path d=\"M17.55 20.8 C17.05 21.32 16.46 22.12 16.48 22.86 C16.5 23.65 17.24 24.14 18.05 24.08 C18.88 24.02 19.55 23.43 19.52 22.65 C19.5 22.02 19.02 21.32 18.55 20.84 C18.26 20.53 17.81 20.53 17.55 20.8 Z\" fill=\"url(#a-tongue)\" stroke=\"#7D3445\" stroke-width=\".46\" stroke-linejoin=\"round\"/>\n  <path d=\"M18.05 21.25 C17.95 21.8 17.95 22.5 18.12 23.0\" fill=\"none\" stroke=\"#D35B70\" stroke-width=\".36\" stroke-linecap=\"round\" opacity=\".7\"/>\n  <ellipse cx=\"17.3\" cy=\"21.9\" rx=\".48\" ry=\".36\" fill=\"#FFE3DC\" opacity=\".68\" transform=\"rotate(-24 17.3 21.9)\"/>\n  <!-- smile corners -->\n  <path d=\"M14.85 20.55 C15.18 21.0 15.55 21.35 16.08 21.68\" fill=\"none\" stroke=\"#4A2A1B\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".9\"/>\n  <path d=\"M21.15 20.55 C20.82 21.0 20.45 21.35 19.92 21.68\" fill=\"none\" stroke=\"#4A2A1B\" stroke-width=\".55\" stroke-linecap=\"round\" opacity=\".9\"/>\n  <!-- whisker dots -->\n  <g fill=\"#7C4A2B\" opacity=\".55\">\n    <circle cx=\"13.0\" cy=\"20.5\" r=\".22\"/><circle cx=\"12.1\" cy=\"19.5\" r=\".2\"/><circle cx=\"12.7\" cy=\"21.55\" r=\".18\"/>\n    <circle cx=\"23.0\" cy=\"20.5\" r=\".22\"/><circle cx=\"23.9\" cy=\"19.5\" r=\".2\"/><circle cx=\"23.3\" cy=\"21.55\" r=\".18\"/>\n  </g>\n  <!-- small chin fluff -->\n  <path d=\"M16.6 23.9 C17.15 24.55 18.85 24.55 19.4 23.9\" fill=\"none\" stroke=\"#C99660\" stroke-width=\".46\" stroke-linecap=\"round\" opacity=\".6\"/>\n\n\n  <!-- 星核的光 -->\n  <circle cx=\"18\" cy=\"29.9\" r=\"8.0\" fill=\"url(#a-core-glow)\" opacity=\".95\"/>\n  <g id=\"a-core-ring\" transform=\"rotate(-17 18 30.1)\">\n    <ellipse cx=\"18\" cy=\"30.1\" rx=\"4.8\" ry=\"1.58\" fill=\"none\" stroke=\"url(#a-core-ring-line)\" stroke-width=\".62\" opacity=\".95\"/>\n    <ellipse cx=\"18\" cy=\"30.1\" rx=\"4.8\" ry=\"1.58\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\".22\" opacity=\".36\"/>\n  </g>\n  <circle cx=\"18\" cy=\"30.1\" r=\"2.92\" fill=\"url(#a-core-rim)\" stroke=\"#281533\" stroke-width=\".6\"/>\n  <circle cx=\"18\" cy=\"30.1\" r=\"2.25\" fill=\"url(#a-core)\"/>\n  <!-- nebula swirl inside core -->\n  <path d=\"M16.05 30.68 C16.45 31.55 17.4 32.05 18.4 31.98 C19.45 31.9 20.15 31.2 20.3 30.3\" fill=\"none\" stroke=\"#8C7DFF\" stroke-width=\".4\" stroke-linecap=\"round\" opacity=\".9\"/>\n  <path d=\"M16.2 29.3 C16.9 28.55 17.95 28.25 18.9 28.5\" fill=\"none\" stroke=\"#7DEBFF\" stroke-width=\".34\" stroke-linecap=\"round\" opacity=\".6\"/>\n  <path d=\"M18.000 28.330 C18.284 29.534 18.516 29.766 19.720 30.050 C18.516 30.334 18.284 30.566 18.000 31.770 C17.716 30.566 17.484 30.334 16.280 30.050 C17.484 29.766 17.716 29.534 18.000 28.330 Z\" fill=\"url(#a-star-gold)\"/>\n  <path d=\"M18.000 29.310 C18.130 29.813 18.237 29.920 18.740 30.050 C18.237 30.180 18.130 30.287 18.000 30.790 C17.870 30.287 17.763 30.180 17.260 30.050 C17.763 29.920 17.870 29.813 18.000 29.310 Z\" fill=\"#FFFDEB\"/>\n  <circle cx=\"19.92\" cy=\"28.9\" r=\".26\" fill=\"#FFF4C8\" opacity=\".9\"/>\n  <circle cx=\"16.3\" cy=\"31.5\" r=\".24\" fill=\"#B8F6FF\" opacity=\".85\"/>\n  <path d=\"M16.2 29.0 C16.65 28.45 17.35 28.12 18.05 28.08\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\".34\" stroke-linecap=\"round\" opacity=\".65\"/>\n  <ellipse cx=\"18\" cy=\"28.9\" rx=\"9.0\" ry=\"5.4\" fill=\"url(#a-core-glow)\" opacity=\".22\"/>\n  <!-- orbit dust rising from core -->\n  <circle cx=\"20.7\" cy=\"27.5\" r=\".3\" fill=\"#FFE9A6\" opacity=\".9\"/>\n  <circle cx=\"14.5\" cy=\"27.2\" r=\".22\" fill=\"#A6F3FF\" opacity=\".85\"/>\n  <path d=\"M22.300 27.380 C22.397 27.723 22.477 27.803 22.820 27.900 C22.477 27.997 22.397 28.077 22.300 28.420 C22.203 28.077 22.123 27.997 21.780 27.900 C22.123 27.803 22.203 27.723 22.300 27.380 Z\" fill=\"#FFF1B5\" opacity=\".9\"/>\n\n\n  <g id=\"a-paw-l\">\n    <path d=\"M11.9 28.7 C10.8 28.2 9.45 28.8 9.0 29.9 C8.55 31.05 9.0 32.4 10.1 33.0 C11.0 33.5 12.1 33.25 12.85 32.55 L15.05 30.75 C15.7 30.2 15.75 29.25 15.2 28.7 C14.68 28.16 13.5 28.12 12.86 28.55 Z\" fill=\"url(#a-paw)\" stroke=\"#4A2A1B\" stroke-width=\".72\" stroke-linejoin=\"round\"/>\n    <path d=\"M11.45 29.05 C11.0 29.55 10.78 30.3 10.86 30.93\" fill=\"none\" stroke=\"#C48F58\" stroke-width=\".44\" stroke-linecap=\"round\" opacity=\".7\"/>\n    <path d=\"M12.7 29.2 C13.08 29.7 13.3 30.25 13.32 30.82\" fill=\"none\" stroke=\"#C48F58\" stroke-width=\".4\" stroke-linecap=\"round\" opacity=\".65\"/>\n    <path d=\"M10.4 30.3 C10.36 31.05 10.62 31.8 11.18 32.25\" fill=\"none\" stroke=\"#FFF3D9\" stroke-width=\".42\" stroke-linecap=\"round\" opacity=\".65\"/>\n  </g>\n  <g id=\"a-paw-r\" transform=\"translate(36 0) scale(-1 1)\">\n    <path d=\"M11.9 28.7 C10.8 28.2 9.45 28.8 9.0 29.9 C8.55 31.05 9.0 32.4 10.1 33.0 C11.0 33.5 12.1 33.25 12.85 32.55 L15.05 30.75 C15.7 30.2 15.75 29.25 15.2 28.7 C14.68 28.16 13.5 28.12 12.86 28.55 Z\" fill=\"url(#a-paw)\" stroke=\"#4A2A1B\" stroke-width=\".72\" stroke-linejoin=\"round\"/>\n    <path d=\"M11.45 29.05 C11.0 29.55 10.78 30.3 10.86 30.93\" fill=\"none\" stroke=\"#C48F58\" stroke-width=\".44\" stroke-linecap=\"round\" opacity=\".7\"/>\n    <path d=\"M12.7 29.2 C13.08 29.7 13.3 30.25 13.32 30.82\" fill=\"none\" stroke=\"#C48F58\" stroke-width=\".4\" stroke-linecap=\"round\" opacity=\".65\"/>\n    <path d=\"M10.4 30.3 C10.36 31.05 10.62 31.8 11.18 32.25\" fill=\"none\" stroke=\"#FFF3D9\" stroke-width=\".42\" stroke-linecap=\"round\" opacity=\".65\"/>\n  </g>\n  <!-- warm glow kisses the paws -->\n  <path d=\"M15.1 29.55 C15.55 28.9 16.3 28.5 17.1 28.55\" fill=\"none\" stroke=\"#FFF2C0\" stroke-width=\".46\" stroke-linecap=\"round\" opacity=\".55\"/>\n  <path d=\"M20.9 29.55 C20.45 28.9 19.7 28.5 18.9 28.55\" fill=\"none\" stroke=\"#FFF2C0\" stroke-width=\".46\" stroke-linecap=\"round\" opacity=\".55\"/>\n\n</svg>\n";
    const BRAND_ICON_URI = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BRAND_ICON_SVG);
    function BrandMark({ size = 30, glow = true, style }) {
      const s = size;
      return h('span', { className: 'xb-brandmark' + (glow ? ' glow' : ''), style: { width: s, height: s, borderRadius: Math.round(s * 0.3), ...style }, 'aria-hidden': true },
        h('img', { src: BRAND_ICON_URI, alt: '', draggable: false, style: { width: '90%', height: '90%', objectFit: 'contain', display: 'block', position: 'relative', zIndex: 1 } }));
    }

    function Tip({ label, children, side }) {
      // 轻量 tooltip：data-tip 由 CSS 绘制，保留原生 title 作为无障碍兜底
      const child = React.Children.only(children);
      return React.cloneElement(child, { 'data-tip': label || child.props['data-tip'], title: child.props.title || label || undefined });
    }

    function Switch({ checked, onChange, disabled, label, hint }) {
      return h('button', {
        type: 'button', role: 'switch', 'aria-checked': !!checked, 'aria-label': label || 'switch',
        className: 'xb-switch' + (checked ? ' on' : ''), disabled: !!disabled, onClick: () => onChange && onChange(!checked), title: hint || label,
      }, h('span', { className: 'knob' }));
    }

    function Kbd({ children }) { return h('kbd', { className: 'xb-kbd' }, children); }

    function Spinner({ size = 18, tone }) { return h('span', { className: 'xb-spinner' + (tone ? ' ' + tone : ''), style: { width: size, height: size } }); }
    /* ============================== 样式（星夜工作台） ============================== */
    const CSS = `
/* =========================================================================
 * 「星夜工作台 · Starry Studio」视觉体系（v2.3）
 * 设计原则：深空靛蓝底 + 星云光晕 + 玻璃卡片 + 暖金点缀；8pt 间距；清晰层级；
 * 所有面板按容器宽度自适应（container query），分屏/全屏都保持对齐与呼吸感。
 * ========================================================================= */
.xb-root{
  --xb-bg:#0b0e18; --xb-bg-2:#0d1120; --xb-surface:#111627; --xb-surface-2:#161c31; --xb-surface-3:#1d2440;
  --xb-line:rgba(255,255,255,.085); --xb-line-2:rgba(255,255,255,.14); --xb-line-3:rgba(255,255,255,.24);
  --xb-text:#f2f4fb; --xb-text-2:#bcc5da; --xb-text-3:#8a94ad; --xb-text-4:#69738c;
  --xb-violet:#8b7bff; --xb-blue:#5b8cff; --xb-cyan:#3dd6ff; --xb-green:#3ddc97; --xb-amber:#ffb84d; --xb-rose:#ff7b93; --xb-pink:#ff7ad9; --xb-gold:#ffcf5c;
  --xb-grad:linear-gradient(135deg,#7c6cff 0%,#5b7cff 55%,#4fa7ff 100%);
  --xb-grad-gold:linear-gradient(135deg,#ffd77a,#ff9f43);
  --xb-glow-1:rgba(124,108,255,.17); --xb-glow-2:rgba(79,167,255,.11);
  --xb-dots:rgba(255,255,255,.06);
  --xb-shadow:0 22px 60px rgba(0,0,0,.58); --xb-elev:0 10px 26px rgba(0,0,0,.34);
  --xb-hi:inset 0 1px 0 rgba(255,255,255,.07);
  --xb-input:#0d1120;
  --xb-stage:a-b;
  position:relative; height:100%; min-height:0; display:flex; flex-direction:column; overflow:hidden;
  color:var(--xb-text);
  font:13px/1.55 -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif;
  background:
    radial-gradient(760px 360px at 6% -10%, var(--xb-glow-1), transparent 62%),
    radial-gradient(640px 320px at 102% 0%, var(--xb-glow-2), transparent 60%),
    var(--xb-bg);
  -webkit-font-smoothing:antialiased; text-rendering:optimizeLegibility;
  container-type:inline-size; container-name:xb;
}
.xb-root *{box-sizing:border-box}
.xb-root button,.xb-root select,.xb-root textarea,.xb-root input{font-family:inherit;color:inherit}
.xb-root button:focus-visible,.xb-root a:focus-visible,.xb-root textarea:focus-visible,.xb-root input:focus-visible{outline:2px solid rgba(139,123,255,.85);outline-offset:2px}
.xb-root ::selection{background:rgba(124,108,255,.35)}
.xb-root:before{content:"";position:absolute;inset:0;pointer-events:none;z-index:0;background-image:radial-gradient(var(--xb-dots) 1px, transparent 1px);background-size:22px 22px;mask-image:linear-gradient(180deg,rgba(0,0,0,.65),transparent 58%);opacity:.75}
body:not([data-ds-dark-theme]) .xb-root{
  --xb-bg:#f2f4fb; --xb-bg-2:#eef1f9; --xb-surface:#ffffff; --xb-surface-2:#f5f7fd; --xb-surface-3:#e9edf9;
  --xb-line:rgba(15,23,42,.09); --xb-line-2:rgba(15,23,42,.15); --xb-line-3:rgba(15,23,42,.26);
  --xb-text:#101828; --xb-text-2:#475467; --xb-text-3:#667085; --xb-text-4:#98a2b3;
  --xb-glow-1:rgba(124,108,255,.10); --xb-glow-2:rgba(79,167,255,.09);
  --xb-dots:rgba(15,23,42,.10);
  --xb-shadow:0 22px 60px rgba(15,23,42,.18); --xb-elev:0 10px 26px rgba(15,23,42,.09);
  --xb-hi:inset 0 1px 0 rgba(255,255,255,.9);
  --xb-input:#f7f9fe;
}
.xb-root > *{position:relative;z-index:1}
.xb-spin{animation:xbSpin 1s linear infinite}
.xb-icon{flex:none;display:block}
@keyframes xbSpin{to{transform:rotate(360deg)}}
@keyframes xbFade{from{opacity:0}to{opacity:1}}
@keyframes xbUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@keyframes xbPop{from{opacity:0;transform:translateY(-4px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes xbPulse{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes xbShimmer{0%{background-position:-420px 0}100%{background-position:420px 0}}
@keyframes xbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes xbGlow{0%,100%{box-shadow:0 0 0 0 rgba(124,108,255,.35)}50%{box-shadow:0 0 0 8px rgba(124,108,255,0)}}
@keyframes xbIndet{0%{transform:translateX(-110%)}100%{transform:translateX(330%)}}
@keyframes xbRec{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.82)}}
@keyframes xbOrbit{to{transform:rotate(360deg)}}

/* ---------- 基础控件 ---------- */
.xb-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--xb-line-2);
  background:linear-gradient(180deg,var(--xb-surface-2),var(--xb-surface));color:var(--xb-text);font-size:12.5px;font-weight:650;line-height:1;
  cursor:pointer;white-space:nowrap;user-select:none;position:relative;flex:none;
  box-shadow:var(--xb-elev),var(--xb-hi);transition:transform .08s ease,filter .15s ease,border-color .15s ease,background .15s ease,box-shadow .15s ease}
.xb-btn:hover{border-color:var(--xb-line-3);filter:brightness(1.06)}
.xb-btn:active{transform:translateY(1px) scale(.99)}
.xb-btn[disabled],.xb-btn.disabled{opacity:.42;cursor:default;pointer-events:none;filter:saturate(.7)}
.xb-btn.primary{background:var(--xb-grad);border-color:transparent;color:#fff;box-shadow:0 8px 22px rgba(88,105,255,.36),inset 0 1px 0 rgba(255,255,255,.3)}
.xb-btn.primary:hover{filter:brightness(1.08)}
.xb-btn.violet{background:linear-gradient(180deg,rgba(124,108,255,.24),rgba(124,108,255,.13));border-color:rgba(139,123,255,.5);color:#e2ddff;box-shadow:0 6px 16px rgba(91,70,220,.18),var(--xb-hi)}
body:not([data-ds-dark-theme]) .xb-root .xb-btn.violet{color:#4b3fd6}
.xb-btn.violet:hover{background:linear-gradient(180deg,rgba(124,108,255,.34),rgba(124,108,255,.2));border-color:rgba(139,123,255,.7)}
.xb-btn.gold{background:var(--xb-grad-gold);border-color:transparent;color:#2a1c00;box-shadow:0 8px 20px rgba(255,159,67,.28),inset 0 1px 0 rgba(255,255,255,.45)}
.xb-btn.gold:hover{filter:brightness(1.06)}
.xb-btn.ghost{background:transparent;border-color:transparent;box-shadow:none;color:var(--xb-text-2)}
.xb-btn.ghost:hover{background:var(--xb-surface-2);color:var(--xb-text);border-color:transparent;filter:none}
.xb-btn.soft{background:var(--xb-surface-2);border-color:var(--xb-line);box-shadow:none;color:var(--xb-text-2)}
.xb-btn.soft:hover{color:var(--xb-text);border-color:var(--xb-line-2)}
.xb-btn.danger{background:linear-gradient(180deg,rgba(255,123,147,.2),rgba(255,123,147,.1));border-color:rgba(255,123,147,.42);color:#ffc2cc;box-shadow:none}
.xb-btn.sm{height:28px;padding:0 10px;font-size:12px;border-radius:9px;gap:5px}
.xb-btn.xs{height:24px;padding:0 8px;font-size:11.5px;border-radius:8px;gap:4px}
.xb-btn.lg{height:36px;padding:0 16px;font-size:13px;border-radius:11px}
.xb-btn.iconbtn{width:32px;padding:0}
.xb-btn.sm.iconbtn{width:28px}
.xb-btn.xs.iconbtn{width:24px}
.xb-btn.on{background:linear-gradient(180deg,rgba(124,108,255,.26),rgba(124,108,255,.14));border-color:rgba(139,123,255,.62);color:#e7e2ff;box-shadow:0 0 0 3px rgba(124,108,255,.12),var(--xb-hi)}
body:not([data-ds-dark-theme]) .xb-root .xb-btn.on{color:#4b3fd6}
.xb-btn.on.green{background:linear-gradient(180deg,rgba(61,220,151,.24),rgba(61,220,151,.12));border-color:rgba(61,220,151,.55);color:#b8f8dc}
body:not([data-ds-dark-theme]) .xb-root .xb-btn.on.green{color:#0d7a53}
.xb-btn.on.gold{background:linear-gradient(180deg,rgba(255,184,77,.26),rgba(255,184,77,.13));border-color:rgba(255,184,77,.55);color:#ffe0aa}
body:not([data-ds-dark-theme]) .xb-root .xb-btn.on.gold{color:#9a5a00}
.xb-btn .cnt{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 4px;border-radius:6px;background:rgba(255,255,255,.12);font-size:10px;font-weight:750;font-variant-numeric:tabular-nums}
body:not([data-ds-dark-theme]) .xb-root .xb-btn .cnt{background:rgba(15,23,42,.08)}
.xb-iconbtn{width:32px;padding:0}

/* tooltip（data-tip） */
[data-tip]{position:relative}
[data-tip]:after{content:attr(data-tip);position:absolute;left:50%;top:calc(100% + 7px);transform:translateX(-50%) translateY(-3px);z-index:90;
  background:#171a2b;color:#eef0fa;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:4px 8px;font-size:11px;font-weight:600;line-height:1.4;
  white-space:nowrap;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .14s ease,transform .14s ease;box-shadow:0 10px 28px rgba(0,0,0,.45)}
[data-tip]:hover:after,[data-tip]:focus-visible:after{opacity:1;visibility:visible;transform:translateX(-50%) translateY(0);transition-delay:.25s}
body:not([data-ds-dark-theme]) .xb-root [data-tip]:after{background:#101828;color:#fff}

.xb-grow{flex:1;min-width:0}
.xb-row{display:flex;align-items:center;gap:8px;min-width:0}
.xb-tag{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 7px;border-radius:6px;font-size:10.8px;font-weight:700;letter-spacing:.02em;white-space:nowrap;flex:none;line-height:1}
.xb-tag.violet{background:rgba(139,123,255,.18);color:#c9c1ff}
.xb-tag.blue{background:rgba(91,140,255,.18);color:#a8c4ff}
.xb-tag.cyan{background:rgba(61,214,255,.15);color:#9ae9ff}
.xb-tag.green{background:rgba(61,220,151,.15);color:#8ff0c4}
.xb-tag.amber{background:rgba(255,184,77,.16);color:#ffd18c}
.xb-tag.gold{background:rgba(255,207,92,.18);color:#ffe19a}
.xb-tag.red{background:rgba(255,123,147,.16);color:#ffb3c0}
.xb-tag.gray{background:var(--xb-surface-3);color:var(--xb-text-2)}
.xb-tag .ic{display:inline-flex}
body:not([data-ds-dark-theme]) .xb-root .xb-tag.violet{color:#5946e0}
body:not([data-ds-dark-theme]) .xb-root .xb-tag.blue{color:#2c63dc}
body:not([data-ds-dark-theme]) .xb-root .xb-tag.cyan{color:#0a7ea8}
body:not([data-ds-dark-theme]) .xb-root .xb-tag.green{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-tag.amber{color:#96600a}
body:not([data-ds-dark-theme]) .xb-root .xb-tag.gold{color:#8a6100}
body:not([data-ds-dark-theme]) .xb-root .xb-tag.red{color:#b3243f}

.xb-kbd{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:6px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-bottom-color:rgba(0,0,0,.35);
  font:600 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#d7dcec;letter-spacing:.02em;flex:none;white-space:nowrap}
body:not([data-ds-dark-theme]) .xb-root .xb-kbd{background:#f2f4fa;border-color:rgba(15,23,42,.14);color:#475467}
.xb-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--xb-text-3)}
.xb-dot.live{background:var(--xb-green);box-shadow:0 0 0 3px rgba(61,220,151,.16)}
.xb-dot.busy{background:var(--xb-violet);animation:xbPulse 1.2s ease infinite}
.xb-dot.warn{background:var(--xb-amber)}
.xb-dot.err{background:var(--xb-rose)}
.xb-spinner{width:20px;height:20px;border-radius:50%;border:2px solid rgba(255,255,255,.14);border-top-color:var(--xb-violet);animation:xbSpin .8s linear infinite;flex:none}
.xb-spinner.sm{width:14px;height:14px;border-width:1.8px}
.xb-spinner.light{border-color:rgba(255,255,255,.22);border-top-color:#fff}
.xb-skel{height:11px;border-radius:7px;background:linear-gradient(90deg,var(--xb-surface-2) 0%,var(--xb-surface-3) 50%,var(--xb-surface-2) 100%);background-size:840px 100%;animation:xbShimmer 1.6s linear infinite}
.xb-skel.h12{height:12px}.xb-skel.h16{height:16px}.xb-skel.h22{height:22px}.xb-skel.h28{height:28px;border-radius:9px}.xb-skel.h44{height:44px;border-radius:12px}
.xb-skel.w30{width:30%}.xb-skel.w40{width:40%}.xb-skel.w50{width:50%}.xb-skel.w60{width:60%}.xb-skel.w70{width:70%}.xb-skel.w80{width:80%}

/* switch */
.xb-switch{width:34px;height:20px;border-radius:999px;border:1px solid var(--xb-line-2);background:var(--xb-surface-3);position:relative;cursor:pointer;padding:0;flex:none;transition:background .18s,border-color .18s;box-shadow:inset 0 1px 3px rgba(0,0,0,.28)}
.xb-switch .knob{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#c9d0e2;transition:left .18s cubic-bezier(.3,1.4,.6,1),background .18s;box-shadow:0 2px 5px rgba(0,0,0,.35)}
.xb-switch.on{background:var(--xb-grad);border-color:transparent;box-shadow:0 3px 10px rgba(91,123,255,.35)}
.xb-switch.on .knob{left:16px;background:#fff}
.xb-switch[disabled]{opacity:.5;cursor:default}

/* ---------- 顶部 AppBar ---------- */
.xb-appbar{flex:none;display:flex;align-items:center;gap:10px;padding:12px 14px 9px;z-index:8}
.xb-brandrow{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
.xb-brandmark{display:inline-flex;align-items:center;justify-content:center;flex:none;position:relative;overflow:hidden;
  background:radial-gradient(circle at 76% 20%,rgba(255,203,98,.20),transparent 44%),radial-gradient(circle at 22% 10%,rgba(255,255,255,.15),transparent 52%),linear-gradient(140deg,#302e7a 0%,#1a1a44 52%,#0b0c20 100%);
  box-shadow:0 7px 18px rgba(17,16,58,.5),inset 0 1px 0 rgba(255,255,255,.22),inset 0 -10px 16px rgba(2,3,16,.5)}
.xb-brandmark:before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 26% 14%,rgba(255,255,255,.18),transparent 58%);pointer-events:none}
.xb-brandmark svg,.xb-brandmark img{position:relative;z-index:1}
.xb-brandtext{min-width:0;display:flex;flex-direction:column;gap:1px;flex:1}
.xb-brandtext .t{font-size:14.5px;font-weight:760;letter-spacing:-.01em;color:var(--xb-text);line-height:1.3;display:flex;align-items:center;gap:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xb-brandtext .s{font-size:10.5px;font-weight:600;letter-spacing:.05em;color:var(--xb-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:uppercase}
.xb-appbar-actions{display:flex;align-items:center;gap:6px;flex:none}

/* ---------- 工程上下文条 ---------- */
.xb-context{position:relative;z-index:30;display:flex;align-items:center;gap:6px;padding:0 14px 9px}
.xb-proj{flex:1;min-width:0;display:flex;align-items:center;gap:9px;height:48px;padding:0 10px 0 8px;border-radius:13px;border:1px solid var(--xb-line);
  background:linear-gradient(180deg,var(--xb-surface-2),var(--xb-surface));box-shadow:var(--xb-elev),var(--xb-hi);cursor:pointer;text-align:left;transition:border-color .15s,filter .15s;position:relative}
.xb-proj:hover{border-color:var(--xb-line-3);filter:brightness(1.03)}
.xb-proj.open{border-color:rgba(139,123,255,.65);box-shadow:0 0 0 3px rgba(124,108,255,.14),var(--xb-elev)}
.xb-eng{width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex:none;position:relative}
.xb-eng.cocos{background:linear-gradient(145deg,rgba(139,123,255,.32),rgba(91,140,255,.16));border:1px solid rgba(139,123,255,.38);color:#cdc6ff}
.xb-eng.html{background:linear-gradient(145deg,rgba(61,214,255,.28),rgba(91,140,255,.14));border:1px solid rgba(61,214,255,.36);color:#9be9ff}
.xb-eng.godot{background:linear-gradient(145deg,rgba(90,200,255,.30),rgba(60,120,255,.16));border:1px solid rgba(90,190,255,.46);color:#bdeeff}
.xb-proj-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;padding:6px 0}
.xb-proj-name{display:flex;align-items:center;gap:6px;min-width:0;font-size:13px;font-weight:720;color:var(--xb-text);line-height:1.35}
.xb-proj-name .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.xb-proj-meta{display:flex;align-items:center;gap:5px;font-size:10.8px;font-weight:550;color:var(--xb-text-3);line-height:1.35;white-space:nowrap;overflow:hidden}
.xb-proj-meta .sep{width:3px;height:3px;border-radius:50%;background:var(--xb-text-4);flex:none}
.xb-proj-meta .mo{overflow:hidden;text-overflow:ellipsis}
.xb-proj-chev{color:var(--xb-text-3);flex:none;transition:transform .2s ease;margin-left:2px}
.xb-proj.open .xb-proj-chev{transform:rotate(180deg)}
.xb-ghostbtn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:48px;padding:0 10px;border-radius:13px;border:1px solid var(--xb-line);background:linear-gradient(180deg,var(--xb-surface-2),var(--xb-surface));color:var(--xb-text-2);font-size:11.5px;font-weight:650;cursor:pointer;flex:none;box-shadow:var(--xb-elev),var(--xb-hi);transition:border-color .15s,color .15s}
.xb-ghostbtn:hover{color:var(--xb-text);border-color:var(--xb-line-3)}
.xb-ghostbtn .cnt{font-variant-numeric:tabular-nums;opacity:.8}
.xb-ghostbtn.on{color:#c9c1ff;border-color:rgba(139,123,255,.55);background:rgba(124,108,255,.14)}
body:not([data-ds-dark-theme]) .xb-root .xb-ghostbtn.on{color:#4b3fd6}

/* 工程菜单 */
.xb-menu{position:absolute;z-index:80;background:var(--xb-surface);border:1px solid var(--xb-line-2);border-radius:14px;box-shadow:var(--xb-shadow),var(--xb-hi);padding:6px;animation:xbPop .16s ease;overflow:hidden}
.xb-proj-menu{left:14px;right:14px;top:calc(100% - 3px);display:flex;flex-direction:column;max-height:min(56vh,460px)}
.xb-menu-search{display:flex;align-items:center;gap:6px;margin:2px 4px 6px;padding:0 9px;height:32px;border-radius:9px;background:var(--xb-input);border:1px solid var(--xb-line);flex:none}
.xb-menu-search input{flex:1;min-width:0;border:0;background:transparent;outline:none;font-size:12px;height:100%}
.xb-menu-search input::placeholder{color:var(--xb-text-4)}
.xb-menu-list{overflow-y:auto;min-height:0;display:flex;flex-direction:column;gap:2px;padding:0 2px 2px}
.xb-menu-list::-webkit-scrollbar{width:8px}
.xb-menu-list::-webkit-scrollbar-thumb{background:var(--xb-line-2);border-radius:99px;border:2px solid transparent;background-clip:padding-box}
.xb-proj-row{display:flex;align-items:center;gap:9px;padding:7px 8px;border-radius:10px;border:0;background:transparent;cursor:pointer;text-align:left;width:100%;transition:background .12s;flex:none}
.xb-proj-row:hover{background:var(--xb-surface-2)}
.xb-proj-row.on{background:linear-gradient(90deg,rgba(124,108,255,.2),rgba(124,108,255,.06))}
.xb-proj-row .chk{margin-left:auto;color:var(--xb-violet);flex:none;display:flex}
.xb-proj-row .row-t{font-size:12.5px;font-weight:660;color:var(--xb-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xb-proj-row .row-m{font-size:10.8px;color:var(--xb-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xb-menu-foot{flex:none;display:flex;align-items:center;gap:6px;padding:7px 8px 3px;margin-top:4px;border-top:1px solid var(--xb-line);font-size:10.8px;color:var(--xb-text-3)}
.xb-menu-foot .path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.8;margin-left:auto;max-width:62%}
.xb-menu-empty{padding:18px 10px;text-align:center;font-size:12px;color:var(--xb-text-3)}

/* ---------- 工具栏 ---------- */
.xb-tools{flex:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:1px 14px 10px;position:relative;z-index:20}
.xb-seg{display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:12px;background:var(--xb-surface);border:1px solid var(--xb-line);box-shadow:var(--xb-elev),var(--xb-hi);flex:none}
.xb-segbtn{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 9px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--xb-text-2);font-size:12px;font-weight:650;cursor:pointer;white-space:nowrap;transition:all .15s ease}
.xb-segbtn:hover{background:var(--xb-surface-2);color:var(--xb-text)}
.xb-segbtn[disabled]{opacity:.42;cursor:default;pointer-events:none}
.xb-segbtn.on{color:#fff;background:var(--xb-grad);box-shadow:0 5px 14px rgba(91,123,255,.38),inset 0 1px 0 rgba(255,255,255,.28)}
.xb-segbtn.on.green{background:linear-gradient(135deg,#24c893,#14a878);box-shadow:0 5px 14px rgba(36,200,147,.32),inset 0 1px 0 rgba(255,255,255,.25)}
.xb-lbl-short{display:none}
.xb-tools .xb-btn.rec{color:#ffd99a;border-color:rgba(255,184,77,.26)}
.xb-tools .xb-btn.rec:hover{border-color:rgba(255,184,77,.55);background:linear-gradient(180deg,rgba(255,184,77,.16),rgba(255,184,77,.06));color:#ffe6b8}
body:not([data-ds-dark-theme]) .xb-root .xb-tools .xb-btn.rec{color:#a2600a;border-color:rgba(255,159,67,.35)}
.xb-tools .xb-btn .cnt{background:rgba(255,255,255,.1)}
body:not([data-ds-dark-theme]) .xb-root .xb-tools .xb-btn .cnt{background:rgba(15,23,42,.08)}

/* 弹出菜单（录制 / 更多） */
.xb-pop{position:absolute;z-index:75;top:calc(100% + 7px);right:0;min-width:230px;background:var(--xb-surface);border:1px solid var(--xb-line-2);border-radius:14px;box-shadow:var(--xb-shadow),var(--xb-hi);padding:8px;animation:xbPop .16s ease}
.xb-pop-title{display:flex;align-items:center;gap:6px;font-size:10.8px;font-weight:750;letter-spacing:.06em;text-transform:uppercase;color:var(--xb-text-3);padding:3px 6px 6px}
.xb-pop-row{display:flex;align-items:center;gap:8px;width:100%;padding:7px 8px;border-radius:9px;border:0;background:transparent;color:var(--xb-text);font-size:12.2px;font-weight:600;cursor:pointer;text-align:left;transition:background .12s}
.xb-pop-row:hover{background:var(--xb-surface-2)}
.xb-pop-row .sub{display:block;font-size:10.6px;font-weight:500;color:var(--xb-text-3);margin-top:1px}
.xb-pop-row[disabled]{opacity:.4;pointer-events:none}
.xb-pop-row .icbox{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:var(--xb-surface-2);color:var(--xb-text-2);flex:none}
.xb-pop-sep{height:1px;background:var(--xb-line);margin:6px 4px}
.xb-pop-label{font-size:10.8px;font-weight:750;letter-spacing:.05em;text-transform:uppercase;color:var(--xb-text-3);padding:4px 8px 5px}
.xb-pop-foot{display:flex;align-items:center;gap:6px;padding:6px 6px 2px;font-size:10.6px;color:var(--xb-text-3)}
.xb-seg-mini{display:flex;gap:3px;padding:3px;border-radius:10px;background:var(--xb-input);border:1px solid var(--xb-line);margin:0 2px}
.xb-seg-mini button{flex:1;height:26px;border:0;border-radius:7px;background:transparent;color:var(--xb-text-2);font-size:11.5px;font-weight:650;cursor:pointer;white-space:nowrap;padding:0 4px}
.xb-seg-mini button:hover{background:var(--xb-surface-2);color:var(--xb-text)}
.xb-seg-mini button.on{background:var(--xb-grad);color:#fff;box-shadow:0 3px 9px rgba(91,123,255,.32)}

/* 录制菜单 */
.xb-rec-pop{width:286px}
.xb-rec-grid{display:flex;gap:5px;padding:0 2px 7px}
.xb-rec-card{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:8px 4px 7px;border-radius:11px;border:1px solid var(--xb-line);background:var(--xb-input);cursor:pointer;transition:all .14s;position:relative}
.xb-rec-card:hover{border-color:rgba(255,184,77,.5);background:rgba(255,184,77,.08)}
.xb-rec-card.on{border-color:rgba(255,184,77,.75);background:linear-gradient(180deg,rgba(255,184,77,.2),rgba(255,184,77,.08));box-shadow:0 0 0 3px rgba(255,184,77,.12)}
.xb-rec-card .s{font-size:15px;font-weight:800;color:#ffe1a8;letter-spacing:-.01em;line-height:1.2;font-variant-numeric:tabular-nums}
.xb-rec-card .h{font-size:9.8px;font-weight:600;color:var(--xb-text-3);line-height:1.3;text-align:center}
.xb-rec-card.on .h{color:#ffd18c}
.xb-rec-card .star{position:absolute;top:-7px;right:-4px;height:16px;padding:0 5px;border-radius:6px;background:var(--xb-grad-gold);color:#2a1c00;font-size:9px;font-weight:800;display:flex;align-items:center;box-shadow:0 3px 8px rgba(255,159,67,.35)}
.xb-pop .ck{display:flex;align-items:center;gap:7px;padding:6px 7px;font-size:11.8px;font-weight:600;color:var(--xb-text-2);cursor:pointer;border-radius:8px}
.xb-pop .ck:hover{background:var(--xb-surface-2)}
.xb-pop .ck input{accent-color:#7c6cff;width:13px;height:13px;margin:0}
.xb-pop-actions{display:flex;gap:6px;padding:4px 2px 2px}
.xb-pop-note{font-size:10.6px;color:var(--xb-text-3);padding:2px 6px 6px;line-height:1.5}

/* ---------- 横幅 / 提示卡 ---------- */
.xb-banners{flex:none;display:flex;flex-direction:column;gap:6px;padding:0 14px 8px;position:relative;z-index:10}
.xb-banner{display:flex;align-items:center;gap:8px;padding:8px 9px 8px 10px;border-radius:12px;font-size:11.8px;font-weight:600;line-height:1.45;border:1px solid;animation:xbUp .2s ease}
.xb-banner .bi{width:22px;height:22px;border-radius:7px;display:flex;align-items:center;justify-content:center;flex:none}
.xb-banner .bt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.xb-banner .bt b{font-weight:750}
.xb-banner .xb-btn{margin-left:auto;flex:none}
.xb-banner.violet{background:linear-gradient(90deg,rgba(124,108,255,.18),rgba(124,108,255,.07));border-color:rgba(139,123,255,.38);color:#ddd7ff}
.xb-banner.violet .bi{background:rgba(139,123,255,.25);color:#cfc7ff}
.xb-banner.warn{background:linear-gradient(90deg,rgba(255,184,77,.16),rgba(255,184,77,.05));border-color:rgba(255,184,77,.38);color:#ffe0b0}
.xb-banner.warn .bi{background:rgba(255,184,77,.22);color:#ffd18c}
.xb-banner.good{background:linear-gradient(90deg,rgba(61,220,151,.16),rgba(61,220,151,.05));border-color:rgba(61,220,151,.38);color:#c3f8e0}
.xb-banner.good .bi{background:rgba(61,220,151,.2);color:#8ff0c4}
.xb-banner.err{background:linear-gradient(90deg,rgba(255,123,147,.16),rgba(255,123,147,.05));border-color:rgba(255,123,147,.4);color:#ffc6cf}
.xb-banner.err .bi{background:rgba(255,123,147,.22);color:#ffb3c0}
.xb-banner .xb-progress{flex:1;max-width:180px;margin-left:auto}
body:not([data-ds-dark-theme]) .xb-root .xb-banner.violet{color:#4b3fd6}
body:not([data-ds-dark-theme]) .xb-root .xb-banner.warn{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-banner.good{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-banner.err{color:#b3243f}

.xb-progress{height:3px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden;flex:none}
.xb-progress>i{display:block;height:100%;width:38%;border-radius:99px;background:linear-gradient(90deg,#8b7bff,#5b8cff,#3dd6ff);animation:xbIndet 1.35s ease-in-out infinite}

/* ---------- 预览舞台 ---------- */
.xb-stage-wrap{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;background:linear-gradient(180deg,#060810,#04060c);overflow:hidden}
.xb-stage{position:relative;flex:1;min-height:0;margin:0 12px 10px;border-radius:18px;overflow:hidden;display:flex;align-items:center;justify-content:center;
  background:
    radial-gradient(80% 62% at 50% 0%,rgba(108,94,255,.17),transparent 64%),
    radial-gradient(60% 55% at 102% 100%,rgba(255,184,77,.07),transparent 62%),
    linear-gradient(180deg,#0b0e1b 0%,#070911 100%);
  border:1px solid rgba(255,255,255,.07);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 20px 46px rgba(0,0,0,.4)}
.xb-stage:before{content:"";position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:20px 20px;mask-image:radial-gradient(72% 70% at 50% 46%,#000,transparent);opacity:.8}
.xb-stage:after{content:"";position:absolute;left:50%;top:-40%;width:70%;height:70%;transform:translateX(-50%);background:radial-gradient(closest-side,rgba(124,108,255,.13),transparent);pointer-events:none;filter:blur(10px)}
.xb-frame{position:relative;z-index:1;border-radius:14px;overflow:hidden;flex:none;background:#07080d;
  box-shadow:0 0 0 1px rgba(255,255,255,.14),0 0 0 5px rgba(255,255,255,.035),0 28px 70px rgba(0,0,0,.62),0 0 70px rgba(108,94,255,.14)}
.xb-frame iframe{display:block;width:100%;height:100%;border:0;background:#07080d}
.xb-overlay{position:absolute;inset:0;z-index:3;pointer-events:none}
.xb-overlay.selecting{pointer-events:auto;cursor:crosshair;background:radial-gradient(120% 100% at 50% 50%,rgba(8,10,20,.12),rgba(6,8,16,.34))}
.xb-hover{position:absolute;border:1.5px solid #9c8dff;background:linear-gradient(180deg,rgba(124,108,255,.24),rgba(124,108,255,.12));border-radius:8px;pointer-events:none;
  box-shadow:0 0 0 1px rgba(0,0,0,.45),0 0 24px rgba(124,108,255,.4),inset 0 0 0 1px rgba(255,255,255,.3);transition:left .07s linear,top .07s linear,width .07s linear,height .07s linear}
.xb-hover-tag{position:absolute;z-index:6;display:inline-flex;align-items:center;gap:5px;background:rgba(15,14,34,.94);color:#f0ecff;border:1px solid rgba(156,141,255,.62);border-radius:9px;padding:4px 8px;font-size:11px;font-weight:700;white-space:nowrap;pointer-events:none;
  box-shadow:0 10px 26px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.1);backdrop-filter:blur(10px);max-width:280px;overflow:hidden;text-overflow:ellipsis}
.xb-drag{position:absolute;border:1.5px solid #b7a8ff;background:linear-gradient(180deg,rgba(139,123,255,.22),rgba(124,108,255,.14));border-radius:6px;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.4),0 0 26px rgba(124,108,255,.35),inset 0 0 0 1px rgba(255,255,255,.25)}
.xb-drag:before,.xb-drag:after{content:"";position:absolute;width:8px;height:8px;border:1.5px solid #fff;border-radius:2px;background:rgba(124,108,255,.85);box-shadow:0 2px 6px rgba(0,0,0,.4)}
.xb-drag:before{left:-4px;top:-4px}
.xb-drag:after{right:-4px;bottom:-4px}
.xb-drag-size{position:absolute;right:5px;bottom:5px;background:rgba(12,11,26,.9);color:#e4deff;border:1px solid rgba(156,141,255,.4);border-radius:6px;padding:2px 6px;font-size:10px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}

/* 选区模式提示条 */
.xb-selbar{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:7;display:flex;align-items:center;gap:7px;padding:5px 6px 5px 10px;border-radius:999px;max-width:calc(100% - 20px);
  background:rgba(13,14,28,.88);border:1px solid rgba(139,123,255,.48);color:#e9e5ff;font-size:11.5px;font-weight:600;line-height:1.35;
  box-shadow:0 12px 32px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.09);backdrop-filter:blur(14px);animation:xbUp .18s ease}
.xb-selbar .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.xb-selbar .txt b{color:#fff;font-weight:750}
.xb-selbar .ic{display:flex;color:#b5a8ff;flex:none;animation:xbPulse 1.6s ease infinite}
.xb-selbar .kbdwrap{display:flex;align-items:center;gap:4px;flex:none;color:#9d95c7;font-size:10.5px;padding-left:2px}
.xb-selbar .exit{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;border:0;background:rgba(255,255,255,.09);color:#d9d4ff;cursor:pointer;flex:none;padding:0}
.xb-selbar .exit:hover{background:rgba(255,255,255,.18);color:#fff}

/* 舞台遮罩（加载 / 错误 / 构建 / 录制） */
.xb-veil{position:absolute;inset:0;z-index:9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:24px;text-align:center;
  background:radial-gradient(80% 70% at 50% 34%,rgba(24,22,58,.86),rgba(6,8,15,.94));backdrop-filter:blur(8px);animation:xbFade .22s ease;color:#e8ebf7}
.xb-veil .logo{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;position:relative;margin-bottom:2px;animation:xbFloat 3.4s ease-in-out infinite}
.xb-veil .logo .ring{position:absolute;inset:-8px;border-radius:20px;border:1px solid rgba(139,123,255,.35);border-top-color:rgba(139,123,255,.9);animation:xbOrbit 1.4s linear infinite}
.xb-veil .logo .ring.r2{inset:-15px;border-radius:24px;border-color:rgba(61,214,255,.16);border-bottom-color:rgba(61,214,255,.65);animation-duration:2.2s;animation-direction:reverse}
.xb-veil .t{font-size:14px;font-weight:750;color:#f4f5fc;letter-spacing:-.01em}
.xb-veil .d{font-size:11.8px;color:#9aa4bf;max-width:330px;line-height:1.6}
.xb-veil .xb-progress{width:200px;margin-top:4px;background:rgba(255,255,255,.1)}
.xb-veil .vsteps{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:5px;font-size:10.5px;color:#939cc0}
.xb-veil .vsteps span{padding:3px 7px;border-radius:7px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
.xb-veil .vsteps i{font-style:normal;opacity:.4}
.xb-veil .rec-hd{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border-radius:999px;background:rgba(255,123,147,.14);border:1px solid rgba(255,123,147,.4);color:#ffc2cc;font-size:11px;font-weight:700;letter-spacing:.04em}
.xb-veil .rec-hd .rd{width:7px;height:7px;border-radius:50%;background:#ff6b85;animation:xbRec 1s ease infinite;box-shadow:0 0 0 3px rgba(255,107,133,.18)}
.xb-veil .err-ico{width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:rgba(255,123,147,.16);border:1px solid rgba(255,123,147,.38);color:#ffb3c0;margin-bottom:2px}
.xb-veil .acts{display:flex;gap:7px;margin-top:6px;flex-wrap:wrap;justify-content:center}
.xb-veil .xg{transition:opacity .28s ease}
.xb-frame.ready .xb-veil.gone{opacity:0;pointer-events:none;visibility:hidden}

/* 状态栏 */
.xb-statusbar{flex:none;display:flex;align-items:center;gap:8px;height:32px;padding:0 14px;background:#05070d;border-top:1px solid rgba(255,255,255,.07);color:#8d97b0;font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden}
.xb-statusbar .sb-scene{color:#e9edf8;font-weight:680;overflow:hidden;text-overflow:ellipsis;min-width:0}
.xb-statusbar .sb-status{padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.07);color:#c9d1e3;font-size:10.2px;flex:none}
.xb-statusbar .sb-status.playing{background:rgba(61,220,151,.14);color:#8ff0c4}
.xb-statusbar .sb-status.paused{background:rgba(255,184,77,.14);color:#ffd18c}
.xb-statusbar .sb-right{margin-left:auto;display:flex;align-items:center;gap:6px;flex:none}
.xb-statusbar .sb-chip{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 6px;border-radius:6px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.06);color:#aab4c9;font-size:10.4px;font-variant-numeric:tabular-nums}
.xb-statusbar .sb-chip.live{color:#9ad9c5}
.xb-statusbar .sb-chip.auto{color:#c3baff;background:rgba(124,108,255,.14);border-color:rgba(124,108,255,.25)}
.xb-statusbar .sb-chip.built{color:#8ff0c4;background:rgba(61,220,151,.1);border-color:rgba(61,220,151,.22)}
.xb-statusbar .sb-chip.warn{color:#ffd18c;background:rgba(255,184,77,.12);border-color:rgba(255,184,77,.25)}
.xb-statusbar .sb-dot{width:6px;height:6px;border-radius:50%;background:#3ddc97;box-shadow:0 0 0 3px rgba(61,220,151,.14);flex:none}
.xb-statusbar .sb-dot.warn{background:#ffb84d;box-shadow:0 0 0 3px rgba(255,184,77,.14)}
.xb-statusbar .sb-dot.busy{background:#8b7bff;box-shadow:0 0 0 3px rgba(139,123,255,.16);animation:xbPulse 1.2s ease infinite}

/* ---------- 弹层通用 ---------- */
.xb-modal{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(4,6,12,.58);backdrop-filter:blur(8px);animation:xbFade .18s ease}
.xb-modal.sheet{align-items:flex-end;padding:8px;background:linear-gradient(180deg,rgba(4,6,12,.18),rgba(4,6,12,.74))}
.xb-modal.help{z-index:60;background:rgba(4,6,12,.66);backdrop-filter:blur(10px)}
.xb-sheet{width:100%;max-width:632px;max-height:calc(100% - 8px);display:flex;flex-direction:column;overflow:hidden;position:relative;
  background:linear-gradient(180deg,var(--xb-surface-2),var(--xb-surface));border:1px solid var(--xb-line-2);border-radius:20px;
  box-shadow:0 30px 90px rgba(0,0,0,.68),0 0 0 1px rgba(0,0,0,.4),var(--xb-hi);animation:xbUp .24s cubic-bezier(.2,.9,.3,1)}
.xb-sheet:before,.xb-card:before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,rgba(139,123,255,.95),rgba(61,214,255,.8),transparent);opacity:.95;z-index:2}
.xb-sheet-head,.xb-card-head{flex:none;display:flex;align-items:center;gap:9px;padding:13px 14px 10px}
.xb-ttl-ico{width:32px;height:32px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex:none;background:linear-gradient(140deg,rgba(139,123,255,.32),rgba(91,140,255,.16));border:1px solid rgba(139,123,255,.42);color:#d9d3ff;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
.xb-ttl-ico.gold{background:linear-gradient(140deg,rgba(255,184,77,.3),rgba(255,123,147,.14));border-color:rgba(255,184,77,.45);color:#ffd99a}
.xb-ttl-ico.green{background:linear-gradient(140deg,rgba(61,220,151,.28),rgba(61,214,255,.12));border-color:rgba(61,220,151,.42);color:#9df3cd}
.xb-ttl-ico.rose{background:linear-gradient(140deg,rgba(255,123,147,.28),rgba(255,184,77,.12));border-color:rgba(255,123,147,.42);color:#ffbcc8}
.xb-ttl-stack{flex:1;min-width:0}
.xb-ttl-stack .t{font-size:14.5px;font-weight:760;color:var(--xb-text);letter-spacing:-.01em;display:flex;align-items:center;gap:6px;flex-wrap:wrap;line-height:1.35}
.xb-ttl-stack .s{font-size:11.2px;color:var(--xb-text-3);line-height:1.45;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.xb-close{width:28px;height:28px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--xb-text-3);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;transition:all .14s}
.xb-close:hover{background:var(--xb-surface-3);color:var(--xb-text)}
.xb-sheet-body,.xb-card-body{flex:1;min-height:0;overflow-y:auto;padding:2px 14px 12px;display:flex;flex-direction:column;gap:11px}
.xb-sheet-foot,.xb-card-foot{flex:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:10px 14px 12px;border-top:1px solid var(--xb-line);background:var(--xb-surface)}
.xb-sheet-foot .foot-left,.xb-sheet-foot .foot-right{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.xb-sheet-foot .foot-right{margin-left:auto}
.xb-card{position:relative;width:100%;max-width:700px;max-height:calc(100% - 16px);display:flex;flex-direction:column;overflow:hidden;
  background:linear-gradient(180deg,var(--xb-surface-2),var(--xb-surface));border:1px solid var(--xb-line-2);border-radius:20px;
  box-shadow:0 30px 90px rgba(0,0,0,.68),0 0 0 1px rgba(0,0,0,.4),var(--xb-hi);animation:xbUp .24s cubic-bezier(.2,.9,.3,1)}
.xb-card:before{background:linear-gradient(90deg,transparent,rgba(255,184,77,.9),rgba(255,123,147,.8),transparent)}
.xb-card-body::-webkit-scrollbar,.xb-sheet-body::-webkit-scrollbar,.xb-guide-body::-webkit-scrollbar,.xb-tour-body::-webkit-scrollbar{width:9px;height:9px}
.xb-card-body::-webkit-scrollbar-thumb,.xb-sheet-body::-webkit-scrollbar-thumb,.xb-guide-body::-webkit-scrollbar-thumb,.xb-tour-body::-webkit-scrollbar-thumb{background:var(--xb-line-2);border-radius:99px;border:2.5px solid transparent;background-clip:padding-box}
.xb-card-body::-webkit-scrollbar-thumb:hover,.xb-sheet-body::-webkit-scrollbar-thumb:hover,.xb-guide-body::-webkit-scrollbar-thumb:hover,.xb-tour-body::-webkit-scrollbar-thumb:hover{background:var(--xb-text-4);background-clip:padding-box;border:2.5px solid transparent}

/* ---------- 选区卡片 ---------- */
.xb-sel-grid{display:flex;gap:11px;align-items:stretch}
.xb-shot{width:158px;flex:none;display:flex;flex-direction:column;gap:5px}
.xb-shot-frame{position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--xb-line-2);background:repeating-conic-gradient(rgba(255,255,255,.045) 0% 25%,transparent 0% 50%) 50%/14px 14px,#0b0d16;min-height:94px;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 24px rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.05)}
.xb-shot-frame img{display:block;max-width:100%;max-height:136px;object-fit:contain}
.xb-shot-frame .noimg{font-size:11px;color:var(--xb-text-3);padding:18px 8px}
.xb-shot-cap{display:flex;align-items:center;gap:5px;font-size:10.4px;color:var(--xb-text-3);font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.xb-shot-cap .ic{flex:none;color:var(--xb-text-4);display:flex}
.xb-facts{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;justify-content:center}
.xb-fact{display:flex;gap:7px;align-items:flex-start;min-width:0}
.xb-fact .fi{width:24px;height:24px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:var(--xb-surface-3);color:var(--xb-text-2);flex:none;margin-top:1px}
.xb-fact .fc{flex:1;min-width:0}
.xb-fact .fk{font-size:9.8px;font-weight:750;letter-spacing:.07em;text-transform:uppercase;color:var(--xb-text-3);line-height:1.3}
.xb-fact .fv{font-size:12px;font-weight:620;color:var(--xb-text);line-height:1.45;word-break:break-word;margin-top:1px}
.xb-fact .fv.mono{font:500 11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--xb-text-2);word-break:break-all}
.xb-sel-node{display:inline-block;max-width:100%;margin-top:3px;padding:2px 6px;border-radius:6px;background:var(--xb-input);border:1px solid var(--xb-line);font:500 10.6px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--xb-text-2);word-break:break-all}
.xb-field{display:flex;flex-direction:column;gap:6px}
.xb-field-head{display:flex;align-items:center;gap:6px}
.xb-field-head .lb{font-size:12px;font-weight:720;color:var(--xb-text)}
.xb-field-head .hint{margin-left:auto;display:inline-flex;align-items:center;gap:4px;font-size:10.6px;color:var(--xb-text-3);font-weight:600}
.xb-instr{width:100%;min-height:80px;max-height:190px;resize:vertical;background:var(--xb-input);color:var(--xb-text);border:1px solid var(--xb-line-2);border-radius:12px;padding:9px 11px;font-size:12.8px;line-height:1.6;outline:none;transition:border-color .15s,box-shadow .15s}
.xb-instr::placeholder{color:var(--xb-text-4)}
.xb-instr:focus{border-color:rgba(139,123,255,.78);box-shadow:0 0 0 3px rgba(124,108,255,.16)}
.xb-chips{display:flex;flex-wrap:wrap;gap:5px}
.xb-chip{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 9px;border-radius:999px;border:1px solid var(--xb-line);background:var(--xb-surface);color:var(--xb-text-2);font-size:11.2px;font-weight:650;cursor:pointer;transition:all .14s}
.xb-chip .ic{display:flex;opacity:.8}
.xb-chip:hover{border-color:rgba(139,123,255,.65);color:#e2ddff;background:rgba(124,108,255,.12)}
body:not([data-ds-dark-theme]) .xb-root .xb-chip:hover{color:#4b3fd6}
.xb-chip.on{border-color:rgba(139,123,255,.72);color:#e4dfff;background:rgba(124,108,255,.18)}
.xb-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.xb-mode{display:flex;align-items:flex-start;gap:7px;padding:7px 8px;border-radius:11px;background:var(--xb-surface);border:1px solid var(--xb-line);min-width:0}
.xb-mode .mi{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--xb-surface-3);color:#c9c2ff}
.xb-mode.send .mi{background:rgba(124,108,255,.2);color:#cfc7ff}
.xb-mode.quick .mi{background:rgba(255,184,77,.18);color:#ffd18c}
.xb-mode.draft .mi{background:rgba(61,214,255,.15);color:#9be9ff}
.xb-mode .mc{flex:1;min-width:0}
.xb-mode .mt{font-size:11.4px;font-weight:730;color:var(--xb-text);line-height:1.35}
.xb-mode .md{font-size:10.4px;line-height:1.45;color:var(--xb-text-3);margin-top:1px}
.xb-note{display:flex;gap:7px;align-items:flex-start;padding:8px 9px;border-radius:11px;font-size:11.4px;line-height:1.55;border:1px solid;font-weight:500}
.xb-note .ic{flex:none;margin-top:1px;display:flex}
.xb-note.info{background:rgba(124,108,255,.1);border-color:rgba(124,108,255,.24);color:#cfc8ff}
.xb-note.warn{background:rgba(255,184,77,.1);border-color:rgba(255,184,77,.28);color:#ffd9a3}
.xb-note.err{background:rgba(255,123,147,.1);border-color:rgba(255,123,147,.3);color:#ffc0ca}
.xb-note.ok{background:rgba(61,220,151,.1);border-color:rgba(61,220,151,.28);color:#b8f5dc}
body:not([data-ds-dark-theme]) .xb-root .xb-note.info{color:#4b3fd6}
body:not([data-ds-dark-theme]) .xb-root .xb-note.warn{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-note.err{color:#b3243f}
body:not([data-ds-dark-theme]) .xb-root .xb-note.ok{color:#0b7d52}
.xb-errbox{display:flex;flex-direction:column;gap:7px;padding:10px;border-radius:12px;background:rgba(255,123,147,.09);border:1px solid rgba(255,123,147,.32)}
.xb-errbox.warn{background:rgba(255,184,77,.09);border-color:rgba(255,184,77,.32)}
.xb-errbox .eh{display:flex;align-items:flex-start;gap:7px;font-size:12.6px;font-weight:740;color:var(--xb-text)}
.xb-errbox .eh .ic{flex:none;margin-top:1px;color:#ffb3c0;display:flex}
.xb-errbox.warn .eh .ic{color:#ffd18c}
.xb-errbox .em{font-size:11.6px;line-height:1.55;color:var(--xb-text-2);word-break:break-word}
.xb-errbox .ex{font-size:11.2px;line-height:1.55;color:var(--xb-text-3);word-break:break-word}
.xb-errbox .efoot{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.xb-errbox .badge{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 7px;border-radius:7px;font-size:10.6px;font-weight:700}
.xb-errbox .badge.ok{background:rgba(61,220,151,.14);color:#8ff0c4;border:1px solid rgba(61,220,151,.28)}
.xb-errbox .badge.bad{background:rgba(255,123,147,.14);color:#ffb3c0;border:1px solid rgba(255,123,147,.28)}

/* 快速修改进行中 */
.xb-quick{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:6px 4px 4px}
.xb-quick .orb{width:66px;height:66px;position:relative;display:flex;align-items:center;justify-content:center;margin-bottom:2px}
.xb-quick .orb .core{width:46px;height:46px;border-radius:15px;display:flex;align-items:center;justify-content:center;background:linear-gradient(140deg,#8471ff,#5b7bff 60%,#3fa6ff);color:#fff;box-shadow:0 10px 26px rgba(91,123,255,.45),inset 0 1px 0 rgba(255,255,255,.35);animation:xbFloat 3s ease-in-out infinite}
.xb-quick .orb .r1,.xb-quick .orb .r2{position:absolute;border-radius:50%;border:1.5px solid transparent;border-top-color:#9c8dff;animation:xbOrbit 1.5s linear infinite}
.xb-quick .orb .r1{inset:0}
.xb-quick .orb .r2{inset:-7px;border-top-color:transparent;border-right-color:rgba(61,214,255,.7);animation-duration:2.3s;animation-direction:reverse}
.xb-quick .qt{font-size:15px;font-weight:760;color:var(--xb-text);display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;letter-spacing:-.01em}
.xb-quick .qt .tm{font-size:11px;font-weight:700;color:#cfc7ff;background:rgba(124,108,255,.16);border:1px solid rgba(124,108,255,.3);border-radius:999px;padding:2px 8px;font-variant-numeric:tabular-nums}
.xb-quick .qd{font-size:11.6px;color:var(--xb-text-3);line-height:1.6;max-width:430px}
.xb-quick .steps{width:100%;max-width:440px;display:flex;flex-direction:column;gap:2px;text-align:left;background:var(--xb-surface);border:1px solid var(--xb-line);border-radius:13px;padding:8px}
.xb-qstep{display:flex;align-items:flex-start;gap:8px;padding:5px 6px;border-radius:8px;font-size:11.8px;color:var(--xb-text-3);font-weight:600;transition:background .2s,color .2s}
.xb-qstep .n{width:20px;height:20px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:var(--xb-surface-3);color:var(--xb-text-3);font-size:10px;font-weight:800;flex:none;font-variant-numeric:tabular-nums}
.xb-qstep .stx{flex:1;min-width:0;line-height:1.5;padding-top:1px}
.xb-qstep .sst{font-size:9.8px;font-weight:750;letter-spacing:.04em;color:var(--xb-text-4);flex:none;padding-top:2px}
.xb-qstep.active{background:rgba(124,108,255,.1);color:var(--xb-text)}
.xb-qstep.active .n{background:var(--xb-grad);color:#fff;box-shadow:0 3px 9px rgba(91,123,255,.35)}
.xb-qstep.active .sst{color:#c9c1ff}
.xb-qstep.done{color:var(--xb-text-2)}
.xb-qstep.done .n{background:rgba(61,220,151,.18);color:#8ff0c4}
.xb-qstep.done .sst{color:#8ff0c4}
.xb-quick .qbar{width:100%;max-width:440px}
.xb-quick .qnote{font-size:10.6px;color:var(--xb-text-3)}

/* 快速修改结果浮卡（舞台底部） */
.xb-result{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:12;width:min(600px,calc(100% - 20px));display:flex;gap:9px;align-items:flex-start;padding:10px 10px 10px 11px;border-radius:15px;
  background:linear-gradient(120deg,rgba(14,32,30,.97),rgba(11,18,31,.98));border:1px solid rgba(61,220,151,.42);box-shadow:0 22px 54px rgba(0,0,0,.58),inset 0 1px 0 rgba(255,255,255,.1);backdrop-filter:blur(14px);animation:xbUp .24s ease;color:#e8f5ef}
.xb-result .ri{width:32px;height:32px;border-radius:10px;background:linear-gradient(140deg,#2fd08f,#17a878);color:#fff;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 6px 16px rgba(36,200,147,.35)}
.xb-result .rc{flex:1;min-width:0}
.xb-result .rt{font-size:12.8px;font-weight:750;color:#f2f7f5;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.xb-result .rd{font-size:11.4px;color:#b6c8c2;line-height:1.5;margin-top:2px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.xb-result .rm{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
.xb-result .rm .m{height:20px;display:inline-flex;align-items:center;gap:4px;padding:0 6px;border-radius:6px;background:rgba(255,255,255,.07);color:#c5d4cf;font-size:10.4px;font-weight:600}
.xb-result .rm .m.file{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.xb-result .acts{display:flex;flex-direction:column;gap:5px;flex:none}
.xb-result .xb-btn.ghost{color:#a9bdb6}
.xb-result .xb-btn.ghost:hover{background:rgba(255,255,255,.09);color:#fff}

/* ---------- 视频弹层 ---------- */
.xb-vtabs{display:flex;gap:6px;overflow-x:auto;padding:2px 1px 4px;flex:none}
.xb-vtabs::-webkit-scrollbar{height:6px}
.xb-vtab{display:flex;align-items:center;gap:6px;padding:4px 8px 4px 4px;border-radius:10px;border:1px solid var(--xb-line);background:var(--xb-surface);cursor:pointer;flex:none;transition:all .14s}
.xb-vtab img{width:48px;height:28px;object-fit:cover;border-radius:6px;background:#000;display:block}
.xb-vtab .vt{font-size:11px;font-weight:650;color:var(--xb-text-2);line-height:1.3;white-space:nowrap}
.xb-vtab .vs{font-size:9.6px;color:var(--xb-text-3);font-weight:600;white-space:nowrap}
.xb-vtab.on{border-color:rgba(255,184,77,.68);background:rgba(255,184,77,.1);box-shadow:0 0 0 3px rgba(255,184,77,.1)}
.xb-vtab.on .vt{color:#ffe1a8}
.xb-player{position:relative;border-radius:15px;overflow:hidden;background:#000;border:1px solid rgba(255,255,255,.14);box-shadow:0 16px 40px rgba(0,0,0,.5),0 0 0 4px rgba(255,255,255,.03);display:flex;align-items:center;justify-content:center;min-height:120px}
.xb-player video{display:block;width:100%;max-height:330px;background:#000;object-fit:contain}
.xb-vmeta{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.xb-vmeta .mchip{display:inline-flex;align-items:center;gap:4px;height:25px;padding:0 7px;border-radius:7px;background:var(--xb-surface);border:1px solid var(--xb-line);font-size:10.8px;font-weight:650;color:var(--xb-text-2);white-space:nowrap}
.xb-vmeta .mchip .ic{display:flex;color:var(--xb-text-3)}
.xb-vmeta .vlink{display:inline-flex;align-items:center;gap:4px;height:27px;padding:0 9px;border-radius:8px;background:var(--xb-surface);border:1px solid var(--xb-line);color:var(--xb-text-2);text-decoration:none;font-size:11.2px;font-weight:650;transition:all .14s;white-space:nowrap}
.xb-vmeta .vlink:hover{border-color:rgba(139,123,255,.6);color:#d9d3ff;background:rgba(124,108,255,.08)}
.xb-vmeta .time{margin-left:auto;font-size:10.6px;color:var(--xb-text-3);display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.xb-rev{border-radius:15px;border:1px solid var(--xb-line);background:var(--xb-surface);overflow:hidden;box-shadow:var(--xb-elev)}
.xb-rev-head{display:flex;align-items:center;gap:11px;padding:11px 12px;background:linear-gradient(120deg,rgba(124,108,255,.13),rgba(61,214,255,.06) 58%,transparent);border-bottom:1px solid var(--xb-line)}
.xb-ring{position:relative;width:56px;height:56px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center}
.xb-ring svg{position:absolute;inset:0;transform:rotate(-90deg)}
.xb-ring .sc{font-size:17px;font-weight:800;color:var(--xb-text);font-variant-numeric:tabular-nums;line-height:1;position:relative;z-index:1}
.xb-ring .of{font-size:8.2px;color:var(--xb-text-3);font-weight:700;margin-top:1px;position:relative;z-index:1;letter-spacing:.04em}
.xb-rev-ttl{flex:1;min-width:0}
.xb-rev-ttl .t{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;font-weight:750;color:var(--xb-text)}
.xb-rev-ttl .s{font-size:10.8px;color:var(--xb-text-3);margin-top:2px;display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.xb-rev-body{padding:11px 12px 12px;display:flex;flex-direction:column;gap:10px}
.xb-rev-sum{font-size:12.2px;line-height:1.65;color:var(--xb-text);background:var(--xb-input);border:1px solid var(--xb-line);border-radius:11px;padding:9px 10px}
.xb-rev-sec .sh{display:flex;align-items:center;gap:6px;font-size:10.4px;font-weight:780;letter-spacing:.07em;text-transform:uppercase;color:var(--xb-text-3);margin-bottom:6px}
.xb-rev-sec .sh .ic{display:flex;color:var(--xb-text-3)}
.xb-rev-sec .sh .n{margin-left:auto;font-variant-numeric:tabular-nums;letter-spacing:0;text-transform:none;font-size:10.4px;color:var(--xb-text-4)}
.xb-issue{display:flex;gap:8px;padding:8px 9px;border-radius:11px;background:var(--xb-input);border:1px solid var(--xb-line);margin-bottom:5px}
.xb-issue:last-child{margin-bottom:0}
.xb-issue .sev{width:6px;height:6px;border-radius:50%;margin-top:6px;flex:none;background:var(--xb-text-4)}
.xb-issue.high .sev{background:#ff7b93;box-shadow:0 0 0 3px rgba(255,123,147,.15)}
.xb-issue.medium .sev{background:#ffb84d;box-shadow:0 0 0 3px rgba(255,184,77,.14)}
.xb-issue.low .sev{background:#7ea0ff}
.xb-issue .ic2{flex:1;min-width:0}
.xb-issue .ih{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:12px;font-weight:680;color:var(--xb-text);line-height:1.45}
.xb-issue .area{font-size:9.8px;font-weight:750;padding:1px 5px;border-radius:5px;background:var(--xb-surface-3);color:var(--xb-text-2);letter-spacing:.02em}
.xb-issue .sevtag{font-size:9.8px;font-weight:750;padding:1px 5px;border-radius:5px}
.xb-issue.high .sevtag{background:rgba(255,123,147,.18);color:#ffb3c0}
.xb-issue.medium .sevtag{background:rgba(255,184,77,.18);color:#ffd18c}
.xb-issue.low .sevtag{background:rgba(126,160,255,.16);color:#b9cbff}
.xb-issue .iev{font-size:11px;line-height:1.55;color:var(--xb-text-3);margin-top:3px;padding-left:8px;border-left:2px solid var(--xb-line-2)}
.xb-issue .isug{font-size:11.2px;line-height:1.55;color:var(--xb-text-2);margin-top:4px;display:flex;gap:5px;align-items:flex-start}
.xb-issue .isug .ic{color:#8ff0c4;margin-top:2px;flex:none;display:flex}
.xb-sug{display:flex;gap:7px;align-items:flex-start;padding:6px 0;font-size:11.8px;line-height:1.55;color:var(--xb-text-2)}
.xb-sug+.xb-sug{border-top:1px dashed var(--xb-line)}
.xb-sug .n{width:18px;height:18px;border-radius:6px;background:rgba(124,108,255,.16);color:#cfc7ff;font-size:9.8px;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none;margin-top:1px}
.xb-sug b{color:var(--xb-text);font-weight:700}
.xb-strs{display:flex;flex-wrap:wrap;gap:5px}
.xb-strs .s{display:inline-flex;align-items:flex-start;gap:4px;font-size:11.2px;line-height:1.45;color:var(--xb-text-2);background:rgba(61,220,151,.08);border:1px solid rgba(61,220,151,.2);border-radius:9px;padding:4px 7px;max-width:100%}
.xb-strs .s .ic{color:#8ff0c4;margin-top:2px;flex:none;display:flex}
.xb-scan{display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px 10px;text-align:center;border-radius:14px;background:linear-gradient(160deg,rgba(124,108,255,.12),var(--xb-surface));border:1px solid rgba(124,108,255,.28)}
.xb-scan .scanico{width:44px;height:44px;border-radius:13px;background:rgba(124,108,255,.18);border:1px solid rgba(124,108,255,.35);display:flex;align-items:center;justify-content:center;color:#cfc7ff;position:relative;overflow:hidden}
.xb-scan .scanico:after{content:"";position:absolute;left:-30%;right:-30%;height:32px;background:linear-gradient(180deg,transparent,rgba(160,148,255,.45),transparent);animation:xbScan 1.6s ease-in-out infinite}
@keyframes xbScan{0%{top:-40%}100%{top:110%}}
.xb-scan .t{font-size:13px;font-weight:740;color:var(--xb-text)}
.xb-scan .d{font-size:11.2px;color:var(--xb-text-3);line-height:1.55;max-width:340px}
.xb-vempty{display:flex;flex-direction:column;align-items:center;gap:9px;padding:10px 8px 8px;text-align:center}
.xb-vempty .art{width:96px;height:66px;border-radius:16px;background:linear-gradient(140deg,rgba(255,184,77,.22),rgba(255,123,147,.12));border:1px solid rgba(255,184,77,.38);display:flex;align-items:center;justify-content:center;color:#ffd99a;position:relative;margin-bottom:2px;box-shadow:0 14px 30px rgba(0,0,0,.25),inset 0 1px 0 rgba(255,255,255,.16)}
.xb-vempty .art:after{content:"";position:absolute;right:-7px;top:-7px;width:22px;height:22px;border-radius:50%;background:linear-gradient(140deg,#ffd77a,#ff9f43);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(255,159,67,.4)}
.xb-vsteps{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:100%;max-width:470px;margin-top:3px}
.xb-vstep{padding:7px 6px;border-radius:10px;background:var(--xb-surface);border:1px solid var(--xb-line);font-size:10.6px;line-height:1.45;color:var(--xb-text-3);text-align:center}
.xb-vstep b{display:block;font-size:11px;color:var(--xb-text-2);font-weight:700;margin-bottom:1px}

/* ---------- AI 引导面板 ---------- */
.xb-focusbar{flex:none;display:flex;flex-direction:column;gap:6px;padding:0 14px 9px;position:relative;z-index:15}
.xb-focus-row{display:flex;gap:6px;align-items:center}
.xb-inputwrap{flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:36px;padding:0 9px;border-radius:11px;background:var(--xb-input);border:1px solid var(--xb-line-2);transition:border-color .15s,box-shadow .15s}
.xb-inputwrap:focus-within{border-color:rgba(139,123,255,.72);box-shadow:0 0 0 3px rgba(124,108,255,.15)}
.xb-inputwrap .ic{color:var(--xb-text-3);flex:none;display:flex}
.xb-inputwrap input{flex:1;min-width:0;border:0;background:transparent;outline:none;font-size:12.5px;height:100%;color:var(--xb-text)}
.xb-inputwrap input::placeholder{color:var(--xb-text-4)}
.xb-inputwrap .clr{width:20px;height:20px;border-radius:6px;border:0;background:var(--xb-surface-3);color:var(--xb-text-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;flex:none}
.xb-inputwrap .clr:hover{background:var(--xb-line-2);color:var(--xb-text)}
.xb-focus-row .xb-btn{height:36px;border-radius:11px}
.xb-presets{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.xb-presets .pl{font-size:10.2px;font-weight:750;color:var(--xb-text-4);letter-spacing:.05em;flex:none;margin-right:1px}
.xb-preset{display:inline-flex;align-items:center;gap:3px;height:23px;padding:0 8px;border-radius:999px;border:1px solid var(--xb-line);background:var(--xb-surface);color:var(--xb-text-2);font-size:10.8px;font-weight:650;cursor:pointer;transition:all .13s}
.xb-preset:hover{border-color:rgba(139,123,255,.55);color:#d9d3ff}
.xb-preset.on{border-color:rgba(139,123,255,.75);background:rgba(124,108,255,.18);color:#e4dfff}
body:not([data-ds-dark-theme]) .xb-root .xb-preset.on{color:#4b3fd6}
.xb-guide-body{flex:1;min-height:0;overflow-y:auto;padding:2px 14px 14px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth;position:relative;z-index:2}
.xb-sec{display:flex;align-items:center;gap:7px;margin:4px 1px 0}
.xb-sec .si{width:23px;height:23px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:var(--xb-surface-3);color:var(--xb-text-2);flex:none}
.xb-sec .st{font-size:11.2px;font-weight:780;letter-spacing:.05em;text-transform:uppercase;color:var(--xb-text-2);white-space:nowrap}
.xb-sec .sn{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:6px;background:var(--xb-surface-3);color:var(--xb-text-2);font-size:10px;font-weight:750;font-variant-numeric:tabular-nums}
.xb-sec .line{flex:1;height:1px;background:linear-gradient(90deg,var(--xb-line),transparent)}
.xb-sec.green .si{background:rgba(61,220,151,.16);color:#8ff0c4}
.xb-sec.amber .si{background:rgba(255,184,77,.16);color:#ffd18c}
.xb-sec.violet .si{background:rgba(124,108,255,.18);color:#cfc7ff}
.xb-sec.rose .si{background:rgba(255,123,147,.16);color:#ffb3c0}

/* 引导 Hero */
.xb-hero{position:relative;overflow:hidden;border-radius:18px;padding:14px 14px 13px;display:flex;flex-direction:column;gap:8px;
  background:linear-gradient(155deg,rgba(124,108,255,.22) 0%,rgba(91,140,255,.1) 38%,var(--xb-surface) 72%);
  border:1px solid rgba(139,123,255,.36);box-shadow:0 16px 42px rgba(40,30,120,.24),var(--xb-hi)}
.xb-hero:before{content:"";position:absolute;right:-60px;top:-80px;width:210px;height:210px;border-radius:50%;background:radial-gradient(circle,rgba(124,108,255,.35),transparent 66%);pointer-events:none}
.xb-hero:after{content:"";position:absolute;left:-40px;bottom:-70px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(61,214,255,.16),transparent 66%);pointer-events:none}
.xb-hero > *{position:relative;z-index:1}
.xb-hero .eyebrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:10.4px;font-weight:780;letter-spacing:.08em;text-transform:uppercase;color:#c9c1ff}
.xb-hero .eyebrow .spark{display:inline-flex;color:#d9d3ff}
.xb-hero .hl{font-size:18px;font-weight:780;line-height:1.36;letter-spacing:-.015em;color:var(--xb-text);margin-top:1px}
.xb-hero .as{font-size:12.4px;line-height:1.7;color:var(--xb-text-2)}
.xb-hero-roles{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:3px;padding-top:9px;border-top:1px solid rgba(255,255,255,.09)}
body:not([data-ds-dark-theme]) .xb-root .xb-hero-roles{border-top-color:rgba(15,23,42,.09)}
.xb-hero-roles .lab{font-size:10.2px;font-weight:700;color:var(--xb-text-3);letter-spacing:.04em;margin-right:1px}
.xb-rolepill{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 7px 0 4px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);font-size:10.4px;font-weight:650;color:var(--xb-text-2);white-space:nowrap}
body:not([data-ds-dark-theme]) .xb-root .xb-rolepill{background:rgba(15,23,42,.045);border-color:rgba(15,23,42,.08)}
.xb-rolepill .ra{width:17px;height:17px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none}
.xb-rolepill.fail{opacity:.72}
.xb-rolepill .rdot{width:5px;height:5px;border-radius:50%;background:#3ddc97;margin-left:1px;flex:none}
.xb-rolepill.fail .rdot{background:#ffb84d}
.xb-hero-meta{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:10.6px;color:var(--xb-text-3);margin-top:1px}
.xb-hero-meta .mi{display:inline-flex;align-items:center;gap:3px;height:20px;padding:0 6px;border-radius:6px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.06);font-weight:600;white-space:nowrap}
body:not([data-ds-dark-theme]) .xb-root .xb-hero-meta .mi{background:rgba(15,23,42,.04);border-color:rgba(15,23,42,.07)}
.xb-hero-meta .mi b{color:var(--xb-text-2);font-weight:700}
.xb-hero-meta .mi .ic{display:flex;opacity:.7}

/* 通用卡片 */
.xb-panel{border-radius:15px;background:var(--xb-surface);border:1px solid var(--xb-line);box-shadow:var(--xb-elev);padding:11px 12px;display:flex;flex-direction:column;gap:7px}
.xb-panel.green{border-color:rgba(61,220,151,.24);background:linear-gradient(170deg,rgba(61,220,151,.07),var(--xb-surface) 46%)}
.xb-strength{display:flex;gap:7px;align-items:flex-start;font-size:12.2px;line-height:1.6;color:var(--xb-text-2)}
.xb-strength+.xb-strength{padding-top:7px;border-top:1px dashed var(--xb-line)}
.xb-strength .ci{width:18px;height:18px;border-radius:6px;background:rgba(61,220,151,.16);color:#8ff0c4;display:inline-flex;align-items:center;justify-content:center;flex:none;margin-top:2px}
.xb-prob{display:flex;gap:8px;align-items:flex-start;padding:7px 0}
.xb-prob+.xb-prob{border-top:1px dashed var(--xb-line)}
.xb-prob .sev{display:inline-flex;align-items:center;justify-content:center;height:20px;padding:0 6px;border-radius:6px;font-size:9.8px;font-weight:780;letter-spacing:.03em;flex:none;margin-top:1px;min-width:24px}
.xb-prob.high .sev{background:rgba(255,123,147,.16);color:#ffb3c0;border:1px solid rgba(255,123,147,.28)}
.xb-prob.medium .sev{background:rgba(255,184,77,.16);color:#ffd18c;border:1px solid rgba(255,184,77,.26)}
.xb-prob.low .sev{background:var(--xb-surface-3);color:var(--xb-text-2);border:1px solid var(--xb-line)}
.xb-prob .pc{flex:1;min-width:0}
.xb-prob .pt{font-size:12.3px;font-weight:650;line-height:1.55;color:var(--xb-text)}
.xb-prob .pe{display:flex;gap:4px;align-items:flex-start;font-size:10.9px;line-height:1.55;color:var(--xb-text-3);margin-top:3px;padding:4px 7px;border-radius:7px;background:var(--xb-input);border:1px solid var(--xb-line);word-break:break-word}
.xb-prob .pe .qi{color:var(--xb-text-4);flex:none;margin-top:2px;display:flex}
.xb-disagree{border-radius:14px;border:1px solid rgba(255,184,77,.26);background:linear-gradient(170deg,rgba(255,184,77,.07),var(--xb-surface) 50%);padding:10px 11px;display:flex;flex-direction:column;gap:6px;box-shadow:var(--xb-elev)}
.xb-disagree .dt{display:flex;align-items:center;gap:6px;font-size:12.2px;font-weight:740;color:var(--xb-text)}
.xb-disagree .dt .di{width:22px;height:22px;border-radius:7px;background:rgba(255,184,77,.18);color:#ffd18c;display:inline-flex;align-items:center;justify-content:center;flex:none}
.xb-disagree .view{display:flex;gap:6px;align-items:flex-start;font-size:11.5px;line-height:1.55;color:var(--xb-text-2);padding-left:2px}
.xb-disagree .view .vr{flex:none;display:inline-flex;align-items:center;gap:4px;font-weight:700;color:var(--xb-text);white-space:nowrap}
.xb-disagree .view .vr .ra{width:17px;height:17px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none}
.xb-disagree .prod{display:flex;gap:6px;align-items:flex-start;font-size:11.5px;line-height:1.55;color:#ffe3b8;background:rgba(255,184,77,.1);border:1px dashed rgba(255,184,77,.32);border-radius:9px;padding:6px 8px}
.xb-disagree .prod .pi{flex:none;margin-top:2px;color:#ffd18c;display:flex}
.xb-disagree .prod b{color:#ffe9c9;font-weight:750}
body:not([data-ds-dark-theme]) .xb-root .xb-disagree .prod{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-disagree .prod b{color:#7a4900}

/* 方案卡 */
.xb-opt{position:relative;border-radius:16px;background:var(--xb-surface);border:1px solid var(--xb-line);box-shadow:var(--xb-elev);padding:12px 12px 11px;display:flex;flex-direction:column;gap:8px;transition:border-color .18s,box-shadow .18s,transform .18s;animation:xbUp .26s ease both}
.xb-opt:hover{border-color:var(--xb-line-3);transform:translateY(-1px)}
.xb-opt.rec{border-color:rgba(139,123,255,.55);background:linear-gradient(175deg,rgba(124,108,255,.14),var(--xb-surface) 46%);box-shadow:0 14px 36px rgba(64,48,170,.24),var(--xb-hi)}
.xb-opt.rec:before{content:"";position:absolute;left:16px;right:16px;top:-1px;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,#9c8dff,#5b8cff,transparent)}
.xb-opt.sent{border-color:rgba(61,220,151,.45)}
.xb-opt-top{display:flex;align-items:flex-start;gap:9px}
.xb-rank{width:28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:800;font-variant-numeric:tabular-nums;background:var(--xb-surface-3);color:var(--xb-text-2);flex:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}
.xb-opt.rec .xb-rank{background:var(--xb-grad);color:#fff;box-shadow:0 6px 16px rgba(91,123,255,.42),inset 0 1px 0 rgba(255,255,255,.3)}
.xb-opt-title{flex:1;min-width:0}
.xb-opt-title .t{font-size:14px;font-weight:750;line-height:1.4;color:var(--xb-text);letter-spacing:-.01em;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.xb-opt-title .ol{font-size:11.8px;color:var(--xb-text-2);line-height:1.55;margin-top:2px}
.xb-rec-star{display:inline-flex;align-items:center;gap:3px;height:20px;padding:0 6px;border-radius:6px;background:var(--xb-grad);color:#fff;font-size:9.8px;font-weight:780;letter-spacing:.03em;box-shadow:0 4px 10px rgba(91,123,255,.35);flex:none}
.xb-opt-tags{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.xb-opt-why{font-size:11.8px;line-height:1.62;color:var(--xb-text-2)}
.xb-opt-why b{color:var(--xb-text);font-weight:720}
.xb-opt-detail{display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--xb-line);padding-top:9px;margin-top:1px}
.xb-opt-detail .dl{display:flex;align-items:center;gap:5px;font-size:10.2px;font-weight:760;letter-spacing:.06em;text-transform:uppercase;color:var(--xb-text-3);margin-bottom:4px}
.xb-opt-detail .dl .ic{display:flex;color:var(--xb-text-3)}
.xb-opt-detail ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px}
.xb-opt-detail ul li{display:flex;gap:6px;align-items:flex-start;font-size:11.6px;line-height:1.58;color:var(--xb-text-2)}
.xb-opt-detail ul li .b{width:5px;height:5px;border-radius:50%;background:var(--xb-violet);flex:none;margin-top:6px}
.xb-opt-detail ol{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px}
.xb-opt-detail ol li{display:flex;gap:7px;align-items:flex-start;font-size:11.6px;line-height:1.58;color:var(--xb-text-2)}
.xb-opt-detail ol li .n{width:17px;height:17px;border-radius:6px;background:var(--xb-surface-3);color:var(--xb-text-2);font-size:9.6px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex:none;margin-top:1px}
.xb-filechips{display:flex;flex-wrap:wrap;gap:4px}
.xb-filechip{font:500 10.4px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--xb-input);border:1px solid var(--xb-line);border-radius:6px;padding:2px 6px;color:var(--xb-text-2);word-break:break-all}
.xb-opt-risk{font-size:11.4px;line-height:1.58;color:#ffd6a3;background:rgba(255,184,77,.08);border:1px solid rgba(255,184,77,.22);border-radius:9px;padding:6px 8px;display:flex;gap:6px;align-items:flex-start}
.xb-opt-risk .ic{flex:none;margin-top:2px;color:#ffd18c;display:flex}
.xb-opt-risk b{color:#ffe3b8;font-weight:720}
body:not([data-ds-dark-theme]) .xb-root .xb-opt-risk{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-opt-risk b{color:#7a4900}
.xb-opt-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:1px}
.xb-opt-actions .spacer{flex:1;min-width:0}
.xb-opt-actions .linkbtn{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;color:var(--xb-text-3);font-size:11.2px;font-weight:650;cursor:pointer;padding:4px 6px;border-radius:7px;white-space:nowrap}
.xb-opt-actions .linkbtn:hover{color:var(--xb-text);background:var(--xb-surface-2)}
.xb-opt-actions .linkbtn .ic{transition:transform .18s;display:flex}
.xb-opt-actions .linkbtn.open .ic{transform:rotate(180deg)}
.xb-sentbar{display:flex;align-items:center;gap:6px;font-size:11.4px;font-weight:700;color:#b8f5dc;background:rgba(61,220,151,.1);border:1px solid rgba(61,220,151,.28);border-radius:9px;padding:6px 8px}
.xb-next{display:flex;gap:9px;align-items:flex-start;border-radius:15px;padding:11px 12px;background:linear-gradient(135deg,rgba(124,108,255,.16),rgba(61,214,255,.06) 60%,var(--xb-surface));border:1px solid rgba(139,123,255,.32);box-shadow:var(--xb-elev)}
.xb-next .ni{width:28px;height:28px;border-radius:9px;background:rgba(124,108,255,.22);border:1px solid rgba(139,123,255,.35);color:#d5ceff;display:flex;align-items:center;justify-content:center;flex:none}
.xb-next .nc{flex:1;min-width:0}
.xb-next .nt{font-size:10.4px;font-weight:780;letter-spacing:.07em;color:#c9c1ff;text-transform:uppercase;display:flex;align-items:center;gap:5px}
.xb-next .nq{font-size:12.8px;font-weight:650;line-height:1.58;color:var(--xb-text);margin-top:3px}
.xb-roles{border-radius:15px;background:var(--xb-surface);border:1px solid var(--xb-line);box-shadow:var(--xb-elev);overflow:hidden}
.xb-roles-head{display:flex;align-items:center;gap:8px;padding:10px 11px;cursor:pointer;user-select:none;width:100%;border:0;background:transparent;text-align:left;color:var(--xb-text);transition:background .14s}
.xb-roles-head:hover{background:var(--xb-surface-2)}
.xb-roles-head .ri{width:26px;height:26px;border-radius:8px;background:rgba(124,108,255,.16);color:#cfc7ff;display:flex;align-items:center;justify-content:center;flex:none}
.xb-roles-head .rt{flex:1;min-width:0}
.xb-roles-head .rt .t{font-size:12.4px;font-weight:720;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.xb-roles-head .rt .s{font-size:10.6px;color:var(--xb-text-3);margin-top:1px}
.xb-roles-head .caret{color:var(--xb-text-3);transition:transform .2s;display:flex;flex:none}
.xb-roles.open .xb-roles-head .caret{transform:rotate(180deg)}
.xb-role-list{padding:2px 10px 10px;display:flex;flex-direction:column;gap:7px}
.xb-role-card{border-radius:12px;border:1px solid var(--xb-line);background:var(--xb-input);padding:9px 10px;display:flex;flex-direction:column;gap:6px}
.xb-role-card.fail{border-color:rgba(255,184,77,.3)}
.xb-role-head{display:flex;align-items:center;gap:8px}
.xb-role-av{width:28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex:none}
.xb-role-head .rn{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.xb-role-head .rn .n{font-size:12.2px;font-weight:730;color:var(--xb-text);display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.xb-role-head .rn .st{font-size:10.2px;color:var(--xb-text-3);font-weight:600}
.xb-role-verdict{font-size:11.8px;line-height:1.62;color:var(--xb-text-2)}
.xb-role-findings{display:flex;flex-direction:column;gap:4px}
.xb-role-finding{display:flex;gap:6px;align-items:flex-start;font-size:11px;line-height:1.55;color:var(--xb-text-2)}
.xb-role-finding .sd{width:5px;height:5px;border-radius:50%;flex:none;margin-top:5px;background:var(--xb-text-4)}
.xb-role-finding.high .sd{background:#ff7b93}
.xb-role-finding.medium .sd{background:#ffb84d}
.xb-role-finding .fe{color:var(--xb-text-3);font-size:10.4px;margin-left:3px}
.xb-role-props{display:flex;flex-direction:column;gap:3px;padding-top:5px;border-top:1px dashed var(--xb-line)}
.xb-role-props .rp{display:flex;gap:5px;align-items:flex-start;font-size:10.8px;line-height:1.5;color:var(--xb-text-3)}
.xb-role-props .rp .ic{flex:none;margin-top:2px;color:#ffd18c;display:flex}
.xb-role-props .rp b{color:var(--xb-text-2);font-weight:680}
.xb-footnote{font-size:10.6px;line-height:1.6;color:var(--xb-text-3);text-align:center;padding:2px 8px 4px}

/* 空态 / 运行态 */
.xb-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;padding:22px 18px;color:var(--xb-text-2);position:relative;z-index:2;overflow-y:auto}
.xb-empty .art{width:78px;height:78px;border-radius:22px;display:flex;align-items:center;justify-content:center;background:linear-gradient(150deg,rgba(124,108,255,.26),rgba(61,214,255,.12));border:1px solid rgba(139,123,255,.36);color:#d5ceff;position:relative;margin-bottom:4px;box-shadow:0 16px 36px rgba(40,30,120,.28),inset 0 1px 0 rgba(255,255,255,.14);flex:none}
.xb-empty .art:after{content:"";position:absolute;inset:-10px;border-radius:28px;border:1px dashed rgba(139,123,255,.24);animation:xbOrbit 26s linear infinite}
.xb-empty .art.amber{background:linear-gradient(150deg,rgba(255,184,77,.28),rgba(255,123,147,.12));border-color:rgba(255,184,77,.4);color:#ffd99a;box-shadow:0 16px 36px rgba(160,90,20,.24),inset 0 1px 0 rgba(255,255,255,.16)}
.xb-empty .art.rose{background:linear-gradient(150deg,rgba(255,123,147,.26),rgba(255,184,77,.12));border-color:rgba(255,123,147,.38);color:#ffb8c4}
.xb-empty .t{font-size:15px;font-weight:760;color:var(--xb-text);letter-spacing:-.01em}
.xb-empty .d{font-size:12px;line-height:1.65;color:var(--xb-text-3);max-width:400px}
.xb-empty code{font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--xb-surface-3);padding:2px 6px;border-radius:6px;color:var(--xb-text-2)}
.xb-empty .acts{display:flex;gap:7px;flex-wrap:wrap;justify-content:center;margin-top:5px}
.xb-empty .tip{font-size:11px;line-height:1.6;color:var(--xb-text-3);max-width:420px}
.xb-welcome{flex:1;min-height:0;overflow-y:auto;padding:12px 14px 16px;display:flex;flex-direction:column;gap:11px;position:relative;z-index:2}
.xb-welcome-hero{display:flex;align-items:center;gap:11px;padding:13px 13px;border-radius:17px;background:linear-gradient(140deg,rgba(124,108,255,.2),rgba(91,140,255,.08) 55%,var(--xb-surface));border:1px solid rgba(139,123,255,.32);box-shadow:var(--xb-elev)}
.xb-welcome-hero .wt{flex:1;min-width:0}
.xb-welcome-hero .wt .t{font-size:15px;font-weight:770;color:var(--xb-text);letter-spacing:-.01em}
.xb-welcome-hero .wt .d{font-size:11.4px;color:var(--xb-text-3);line-height:1.55;margin-top:2px}
.xb-welcome-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.xb-wfeat{display:flex;gap:8px;align-items:flex-start;padding:9px 10px;border-radius:13px;background:var(--xb-surface);border:1px solid var(--xb-line);box-shadow:var(--xb-elev)}
.xb-wfeat .fi{width:30px;height:30px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex:none}
.xb-wfeat .ft{font-size:12px;font-weight:730;color:var(--xb-text);line-height:1.35}
.xb-wfeat .fd{font-size:10.6px;line-height:1.5;color:var(--xb-text-3);margin-top:2px}
.xb-welcome-cta{display:flex;flex-direction:column;gap:7px;padding:11px 12px;border-radius:15px;background:var(--xb-surface);border:1px solid var(--xb-line);box-shadow:var(--xb-elev)}
.xb-welcome-cta .row{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.xb-welcome-cta .ws{font-size:10.8px;color:var(--xb-text-3);display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0}
.xb-welcome-cta .ws code{font:10.8px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--xb-input);border:1px solid var(--xb-line);border-radius:6px;padding:1px 5px;color:var(--xb-text-2);word-break:break-all}
.xb-run{display:flex;flex-direction:column;gap:10px}
.xb-run-hero{display:flex;align-items:center;gap:11px;padding:12px;border-radius:15px;background:linear-gradient(140deg,rgba(124,108,255,.18),var(--xb-surface));border:1px solid rgba(139,123,255,.32)}
.xb-run-hero .orb{width:40px;height:40px;border-radius:13px;background:linear-gradient(140deg,#8471ff,#5b7bff 60%,#3fa6ff);display:flex;align-items:center;justify-content:center;color:#fff;flex:none;position:relative;box-shadow:0 8px 22px rgba(91,123,255,.4)}
.xb-run-hero .orb:after{content:"";position:absolute;inset:-6px;border-radius:17px;border:1.5px solid transparent;border-top-color:#9c8dff;animation:xbOrbit 1.4s linear infinite}
.xb-run-hero .tt{flex:1;min-width:0}
.xb-run-hero .tt .t{font-size:13.6px;font-weight:750;color:var(--xb-text)}
.xb-run-hero .tt .d{font-size:11.2px;color:var(--xb-text-3);line-height:1.55;margin-top:2px}
.xb-role-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.xb-role-tile{display:flex;flex-direction:column;align-items:center;gap:4px;padding:9px 4px 8px;border-radius:12px;background:var(--xb-surface);border:1px solid var(--xb-line);text-align:center;position:relative;overflow:hidden}
.xb-role-tile:after{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,var(--tc,#8b7bff),transparent);opacity:.85;animation:xbPulse 1.5s ease infinite}
.xb-role-tile .a{width:30px;height:30px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:var(--tb,rgba(139,123,255,.16));color:var(--tc,#c9c1ff)}
.xb-role-tile .n{font-size:9.8px;font-weight:650;line-height:1.35;color:var(--xb-text-2)}
.xb-role-tile .dot{width:5px;height:5px;border-radius:50%;background:var(--tc,#8b7bff);animation:xbPulse 1.1s ease infinite}
.xb-role-tile.done:after{animation:none;background:linear-gradient(90deg,transparent,#3ddc97,transparent)}
.xb-role-tile.done .dot{background:#3ddc97;animation:none}
.xb-role-tile.fail:after{background:linear-gradient(90deg,transparent,#ffb84d,transparent);animation:none}
.xb-role-tile.fail .dot{background:#ffb84d;animation:none}
.xb-inline-banner{display:flex;align-items:center;gap:7px;padding:7px 10px;border-radius:11px;font-size:11.4px;font-weight:650;background:rgba(124,108,255,.12);border:1px solid rgba(124,108,255,.28);color:#d5ceff;animation:xbFade .2s ease}
.xb-inline-banner.warn{background:rgba(255,184,77,.1);border-color:rgba(255,184,77,.28);color:#ffd9a3}
.xb-inline-banner.green{background:rgba(61,220,151,.1);border-color:rgba(61,220,151,.28);color:#b8f5dc}

/* ---------- 功能导览 ---------- */
.xb-tour-card{width:100%;max-width:720px;max-height:calc(100% - 16px);display:flex;flex-direction:column;overflow:hidden;background:linear-gradient(180deg,var(--xb-surface-2),var(--xb-surface));border:1px solid var(--xb-line-2);border-radius:22px;box-shadow:0 34px 100px rgba(0,0,0,.72),var(--xb-hi);position:relative;animation:xbUp .24s cubic-bezier(.2,.9,.3,1)}
.xb-tour-card:before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,#9c8dff,#5b8cff,#ffcf5c,transparent);z-index:2}
.xb-tour-hero{position:relative;overflow:hidden;padding:18px 18px 14px;background:radial-gradient(120% 160% at 0% 0%,rgba(124,108,255,.28),transparent 55%),radial-gradient(90% 120% at 100% 0%,rgba(255,207,92,.12),transparent 55%)}
.xb-tour-hero:after{content:"";position:absolute;right:-40px;top:-60px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle,rgba(91,140,255,.3),transparent 66%)}
.xb-tour-hero .row{display:flex;align-items:center;gap:11px;position:relative;z-index:1}
.xb-tour-hero .ttl{font-size:18px;font-weight:790;letter-spacing:-.015em;color:var(--xb-text);line-height:1.3}
.xb-tour-hero .sub{font-size:11.2px;font-weight:650;color:#c9c1ff;letter-spacing:.04em;margin-top:2px}
.xb-tour-hero .intro{position:relative;z-index:1;font-size:12.4px;line-height:1.65;color:var(--xb-text-2);margin-top:10px;max-width:580px}
.xb-tour-body{flex:1;min-height:0;overflow-y:auto;padding:2px 18px 12px;display:flex;flex-direction:column;gap:12px}
.xb-tour-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.xb-feat{display:flex;gap:9px;align-items:flex-start;padding:10px 11px;border-radius:14px;background:var(--xb-surface);border:1px solid var(--xb-line);box-shadow:var(--xb-elev);transition:border-color .15s,transform .15s}
.xb-feat:hover{border-color:var(--xb-line-3);transform:translateY(-1px)}
.xb-feat .fi{width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
.xb-feat .fc{flex:1;min-width:0}
.xb-feat .ft{font-size:12.8px;font-weight:750;color:var(--xb-text);display:flex;align-items:center;gap:5px;line-height:1.35}
.xb-feat .ft .no{font-size:9.6px;font-weight:800;color:var(--xb-text-4);background:var(--xb-surface-3);border-radius:5px;padding:1px 4px;font-variant-numeric:tabular-nums}
.xb-feat .fd{font-size:11.2px;line-height:1.58;color:var(--xb-text-3);margin-top:3px}
.xb-feat .fh{display:inline-flex;align-items:center;gap:4px;margin-top:5px;font-size:10.4px;font-weight:650;color:var(--xb-text-2);background:var(--xb-surface-2);border:1px solid var(--xb-line);border-radius:6px;padding:2px 6px}
.xb-feat .fh .ic{color:#c9c1ff;display:flex}
.xb-tour-sec{display:flex;align-items:center;gap:6px;font-size:10.6px;font-weight:780;letter-spacing:.07em;text-transform:uppercase;color:var(--xb-text-3);margin:2px 1px 0}
.xb-tour-sec .line{flex:1;height:1px;background:var(--xb-line)}
.xb-shortcuts{display:flex;flex-wrap:wrap;gap:5px}
.xb-sc{display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border-radius:9px;background:var(--xb-surface);border:1px solid var(--xb-line);font-size:10.8px;font-weight:600;color:var(--xb-text-2)}
.xb-sc .keys{display:inline-flex;gap:3px;align-items:center}
.xb-tour-note{font-size:11px;line-height:1.6;color:var(--xb-text-3);background:var(--xb-input);border:1px dashed var(--xb-line-2);border-radius:11px;padding:8px 10px;display:flex;gap:7px;align-items:flex-start}
.xb-tour-note .ic{flex:none;margin-top:2px;color:#ffd18c;display:flex}
.xb-tour-foot{flex:none;display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:11px 18px 13px;border-top:1px solid var(--xb-line);background:var(--xb-surface)}
.xb-tour-foot .ver{font-size:10.6px;color:var(--xb-text-3);font-weight:600;display:flex;align-items:center;gap:5px}
.xb-tour-foot .sp{flex:1}

/* Toast */
.xb-toast{position:absolute;left:50%;bottom:46px;transform:translateX(-50%);z-index:95;display:flex;align-items:center;gap:7px;padding:8px 12px;border-radius:12px;max-width:min(88%,580px);
  background:rgba(17,20,36,.96);color:#f1f3fa;border:1px solid rgba(255,255,255,.16);box-shadow:0 18px 44px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.1);backdrop-filter:blur(14px);
  font-size:12px;font-weight:650;line-height:1.45;animation:xbUp .2s ease;pointer-events:none}
.xb-toast .ti{width:22px;height:22px;border-radius:7px;display:flex;align-items:center;justify-content:center;flex:none;background:rgba(61,220,151,.18);color:#8ff0c4}
.xb-toast.err .ti{background:rgba(255,123,147,.2);color:#ffb3c0}
.xb-toast.violet .ti{background:rgba(124,108,255,.24);color:#d5ceff}
.xb-toast.gold .ti{background:rgba(255,184,77,.2);color:#ffd99a}

/* 顶栏入口按钮 */
.xb-header-util{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 9px 0 5px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary,#aab2c2);font-size:12px;font-weight:660;cursor:pointer;position:relative;transition:background .14s,color .14s,border-color .14s;white-space:nowrap;flex:none}
.xb-header-util .hm{width:22px;height:22px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;flex:none;box-shadow:0 3px 8px rgba(91,123,255,.35),inset 0 1px 0 rgba(255,255,255,.35)}
.xb-header-util:hover{background:var(--dsw-alias-bg-layer-2,#262933);color:var(--dsw-alias-label-primary,#e9ebf2);border-color:rgba(255,255,255,.1)}
.xb-header-util.active{color:#dfe0ff;background:rgba(124,108,255,.16);border-color:rgba(139,123,255,.35)}
.xb-header-util .hd{width:6px;height:6px;border-radius:50%;background:linear-gradient(135deg,#8b7bff,#4fa7ff);box-shadow:0 0 0 2px var(--dsw-alias-bg-base,#15161c);margin-left:1px;flex:none}

/* ---------- 自适应 ---------- */
@container xb (max-width: 540px){
  .xb-appbar{padding:10px 11px 8px}
  .xb-context{padding:0 11px 8px}
  .xb-tools{padding:1px 11px 8px}
  .xb-banners{padding:0 11px 7px}
  .xb-focusbar{padding:0 11px 8px}
  .xb-guide-body{padding:2px 11px 12px}
  .xb-welcome{padding:10px 11px 14px}
  .xb-stage{margin:0 9px 8px;border-radius:15px}
  .xb-statusbar{padding:0 11px}
  .xb-brandtext .t{font-size:13.8px}
  .xb-brandtext .s{display:none}
  .xb-lbl-full{display:none}
  .xb-lbl-short{display:inline}
  .xb-proj-menu{left:11px;right:11px}
  .xb-auto-wide{display:none}
  .xb-hero .hl{font-size:16.5px}
  .xb-hero{padding:12px 11px 11px;border-radius:16px}
  .xb-opt{padding:11px 10px 10px;border-radius:14px}
  .xb-sel-grid{gap:9px}
  .xb-shot{width:126px}
  .xb-shot-frame img{max-height:108px}
  .xb-modes{grid-template-columns:1fr;gap:5px}
  .xb-mode{padding:6px 8px;align-items:center}
  .xb-mode .md{margin-top:0}
  .xb-tour-grid{grid-template-columns:1fr}
  .xb-role-grid{gap:4px}
  .xb-role-tile .n{font-size:9.2px}
  .xb-tour-hero{padding:15px 13px 12px}
  .xb-tour-body{padding:2px 13px 10px}
  .xb-tour-foot{padding:10px 13px 11px}
  .xb-card,.xb-sheet{border-radius:16px}
  .xb-welcome-grid{grid-template-columns:1fr}
}
@container xb (max-width: 400px){
  .xb-tools .xb-btn.opt .xb-lbl-short{display:none}
  .xb-tools .xb-btn.opt{padding:0;width:28px}
  .xb-tools .xb-btn.opt .cnt{position:absolute;top:-5px;right:-5px;min-width:14px;height:14px;padding:0 2px;font-size:8.5px;border-radius:5px;background:#7c6cff;color:#fff;box-shadow:0 2px 5px rgba(0,0,0,.35)}
  .xb-segbtn{padding:0 7px;font-size:11.4px;gap:4px}
  .xb-proj{height:46px;gap:7px}
  .xb-ghostbtn{height:46px;padding:0 8px}
  .xb-sel-grid{flex-direction:column}
  .xb-shot{width:100%;flex-direction:row;align-items:center;gap:8px}
  .xb-shot-frame{width:124px;flex:none;min-height:80px}
  .xb-shot-frame img{max-height:94px}
  .xb-shot-cap{font-size:10px;white-space:normal;line-height:1.4}
  .xb-facts{gap:5px}
  .xb-sheet-foot{padding:9px 10px 11px}
  .xb-sheet-foot .foot-left{order:2;width:100%;justify-content:flex-start}
  .xb-sheet-foot .foot-right{order:1;width:100%;margin-left:0;flex-wrap:wrap}
  .xb-sheet-foot .foot-right .xb-btn.primary{flex:1;min-width:132px}
  .xb-hero .hl{font-size:15.5px}
  .xb-opt-actions .spacer{display:none}
  .xb-opt-actions .linkbtn{margin-left:auto}
  .xb-vsteps{grid-template-columns:1fr}
  .xb-rev-head{gap:8px;padding:9px}
  .xb-ring{width:46px;height:46px}
  .xb-ring .sc{font-size:14px}
  .xb-tour-foot .ver{display:none}
  .xb-rolepill .rname{display:none}
  .xb-rolepill{padding:0 4px}
  .xb-hero-meta .mi{font-size:10px}
  .xb-vempty .art{width:78px;height:54px}
}
@media (prefers-reduced-motion: reduce){
  .xb-root *{animation-duration:.001s!important;animation-iteration-count:1!important;transition-duration:.001s!important}
}

/* 追加：工程包装、自动评审、历史菜单、结果浮卡定位 */
.xb-proj-wrap{flex:1;min-width:0;display:flex;position:static}
.xb-proj-wrap .xb-proj{flex:1;min-width:0}
.xb-auto{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 8px;border-radius:9px;border:1px solid var(--xb-line);background:var(--xb-surface);font-size:10.8px;font-weight:650;color:var(--xb-text-2);flex:none;white-space:nowrap;box-shadow:var(--xb-elev),var(--xb-hi)}
.xb-auto .xb-switch{width:30px;height:18px}
.xb-auto .xb-switch .knob{width:12px;height:12px}
.xb-auto .xb-switch.on .knob{left:14px}
.xb-hist-menu{right:14px;left:auto;top:calc(100% - 3px);width:min(340px,calc(100% - 28px));max-height:min(54vh,430px);overflow:auto;display:flex;flex-direction:column;gap:2px;z-index:85}
.xb-result{bottom:44px !important}
.xb-selbar{z-index:8}
@media (prefers-reduced-motion: reduce){
  .xb-root *{animation-duration:.001s!important;animation-iteration-count:1!important;transition-duration:.001s!important}
}

/* v2.3.1 视觉修正：滚动区防压缩 / 聚焦 chip 单行 / 窄屏工具栏两行带文字 */
.xb-guide-body > *,.xb-tour-body > *,.xb-sheet-body > *,.xb-card-body > *,.xb-welcome > *,.xb-empty > *{flex-shrink:0}
.xb-presets{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
.xb-presets::-webkit-scrollbar{display:none}
.xb-presets .pl,.xb-presets .xb-preset{flex:none}
@container xb (max-width:400px){
  .xb-tools .xb-btn.opt{width:auto;padding:0 9px;order:3}
  .xb-tools .xb-btn.opt .xb-lbl-short{display:inline}
  .xb-tools .xb-btn.opt .cnt{position:static;min-width:17px;height:17px;padding:0 4px;font-size:10px;border-radius:6px;background:rgba(255,255,255,.12);color:inherit;box-shadow:none}
  .xb-tools .xb-seg{order:1}
  .xb-tools > div:last-child{order:2}
  .xb-tools > div:last-child .btn{}
}
body:not([data-ds-dark-theme]) .xb-root .xb-tools .xb-btn.opt .cnt{background:rgba(15,23,42,.08)}
body:not([data-ds-dark-theme]) .xb-root .xb-tools .xb-btn.opt .cnt{color:inherit}

@container xb (max-width:400px){
  .xb-tools > .xb-seg{order:1}
  .xb-tools > .xb-more-wrap{order:2;margin-left:auto}
  .xb-tools > .xb-rec-wrap{order:3}
  .xb-tools > .xb-btn.opt{order:3}
}

.xb-tools-extra{display:contents}
@container xb (max-width:400px){
  .xb-tools-extra{display:flex;align-items:center;gap:6px;flex-basis:100%;order:4;min-width:0}
  .xb-tools-extra > *{order:0 !important}
  .xb-tools > .xb-seg{order:1}
  .xb-tools > .xb-more-wrap{order:2;margin-left:auto}
}

/* 窄栏舞台功能速览卡（仅窄栏显示） */
.xb-stage-hints{display:none}
@container xb (max-width:540px){
  .xb-stage{padding-bottom:150px}
  .xb-stage-hints{position:absolute;left:10px;right:10px;bottom:10px;z-index:4;display:flex;flex-direction:column;gap:5px}
  .xb-hintcard{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border-radius:11px;background:rgba(15,20,36,.92);border:1px solid rgba(255,255,255,.1);cursor:pointer;text-align:left;color:#e8ecf8;box-shadow:0 8px 20px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.06);backdrop-filter:blur(12px);transition:border-color .15s,background .15s}
  .xb-hintcard:hover{border-color:rgba(139,123,255,.5);background:rgba(22,28,48,.96)}
  .xb-hintcard[disabled]{opacity:.5;cursor:default}
  .xb-hintcard .hi{width:28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex:none}
  .xb-hintcard .ht{flex:1;min-width:0}
  .xb-hintcard .htt{font-size:11.4px;font-weight:720;color:#f1f3fa;line-height:1.35;display:flex;align-items:center;gap:5px;min-width:0;white-space:nowrap;overflow:hidden}
  .xb-hintcard .htd{font-size:10.2px;line-height:1.35;color:#93a0bd;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .xb-hintcard .hchev{color:#7f8aa5;display:flex;flex:none}
  .xb-hintcard .hk{font-size:9.4px;color:#cfc7ff;background:rgba(124,108,255,.16);border:1px solid rgba(139,123,255,.28);border-radius:5px;padding:0 4px;height:16px;display:inline-flex;align-items:center;font-weight:700;flex:none}
}
@container xb (max-width:400px){
  .xb-stage{padding-bottom:146px}
  .xb-hintcard{padding:5px 7px;gap:7px}
  .xb-hintcard .hi{width:25px;height:25px;border-radius:8px}
  .xb-hintcard .htt{font-size:11px}
  .xb-hintcard .htd{font-size:9.8px}
}

.xb-result .acts{flex-direction:row;align-items:center}
.xb-role-verdict{color:var(--xb-text);font-weight:560}

.xb-toast.top{bottom:auto;top:10px}


/* ===== v2.5 开发向导：7 步路线 / 体检 / 下一步 ===== */
.xb-v25{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:18px;border:1px solid rgba(139,123,255,.3);background:linear-gradient(180deg,rgba(124,108,255,.11),rgba(124,108,255,.035) 42%,var(--xb-surface));}
.xb-v25-head{display:flex;flex-direction:column;gap:6px}
.xb-v25-hl{display:flex;align-items:center;justify-content:space-between;gap:8px}
.xb-v25-eye{display:flex;align-items:center;gap:6px;font-size:11.2px;font-weight:760;color:#cfc7ff;letter-spacing:.02em}
.xb-v25-prog{font-size:10.6px;color:var(--xb-text-3);font-weight:650}
.xb-v25-bar{height:5px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden}
.xb-v25-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#7c6cff,#3dd6ff)}
.xb-v25-steps{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
.xb-v25-steps::-webkit-scrollbar{display:none}
.xb-v25-step{flex:1 0 76px;min-width:72px;display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:7px 7px 6px;border-radius:11px;background:var(--xb-surface);border:1px solid var(--xb-line);opacity:.82}
.xb-v25-step .num{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10.4px;font-weight:800;background:rgba(255,255,255,.07);color:var(--xb-text-3)}
.xb-v25-step .nm{font-size:10.2px;font-weight:700;color:var(--xb-text-2);line-height:1.35;min-height:27px}
.xb-v25-step .stl{font-size:9.2px;font-weight:750;letter-spacing:.03em;color:var(--xb-text-4)}
.xb-v25-step.done{border-color:rgba(61,220,151,.24);background:rgba(61,220,151,.06);opacity:.95}
.xb-v25-step.done .num{background:rgba(61,220,151,.2);color:#8ff0c4}
.xb-v25-step.done .stl{color:#8ff0c4}
.xb-v25-step.now{border-color:rgba(124,108,255,.62);background:rgba(124,108,255,.15);opacity:1;box-shadow:0 0 0 1px rgba(124,108,255,.25)}
.xb-v25-step.now .num{background:var(--xb-grad);color:#fff}
.xb-v25-step.now .nm{color:var(--xb-text)}
.xb-v25-step.now .stl{color:#cfc7ff}
.xb-v25-now{display:flex;flex-direction:column;gap:4px;padding:9px 10px;border-radius:12px;background:rgba(6,8,18,.34);border:1px solid var(--xb-line)}
.xb-v25-now .badge{display:inline-flex;align-items:center;gap:5px;align-self:flex-start;font-size:9.8px;font-weight:760;color:#cfc7ff;letter-spacing:.04em}
.xb-v25-now .ttl{font-size:15.2px;font-weight:790;color:var(--xb-text);line-height:1.35;letter-spacing:-.01em}
.xb-v25-now .dsc{font-size:11.8px;line-height:1.62;color:var(--xb-text-2)}
.xb-v25-now .ev{display:flex;align-items:center;gap:4px;font-size:10.4px;color:var(--xb-text-3);margin-top:1px}
.xb-v25-sec{display:flex;align-items:center;gap:6px;font-size:11.6px;font-weight:760;color:var(--xb-text);margin-top:2px}
.xb-v25-sec .ic{display:flex;color:#a99cff}
.xb-v25-sec .hint{font-size:10.2px;font-weight:500;color:var(--xb-text-3);margin-left:2px}
.xb-v25-scores{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.xb-v25-score{padding:8px 9px;border-radius:11px;background:var(--xb-surface);border:1px solid var(--xb-line);display:flex;flex-direction:column;gap:3px}
.xb-v25-score .top{display:flex;align-items:center;justify-content:space-between;gap:6px}
.xb-v25-score .lb{font-size:11.4px;font-weight:760;color:var(--xb-text)}
.xb-v25-score .pill{font-size:9.4px;font-weight:760;padding:1px 6px;border-radius:99px;white-space:nowrap}
.xb-v25-score .pill.good{background:rgba(61,220,151,.15);color:#8ff0c4}
.xb-v25-score .pill.ok{background:rgba(255,184,77,.15);color:#ffd18c}
.xb-v25-score .pill.todo{background:rgba(255,123,147,.15);color:#ffb3c0}
.xb-v25-score .pill.unknown{background:rgba(255,255,255,.08);color:var(--xb-text-3)}
.xb-v25-score .pl{font-size:10.6px;line-height:1.55;color:var(--xb-text-2)}
.xb-v25-score .ev{font-size:9.4px;line-height:1.4;color:var(--xb-text-4)}
.xb-v25-next{display:flex;flex-direction:column;gap:5px;padding:10px 11px;border-radius:13px;background:linear-gradient(135deg,rgba(124,108,255,.17),rgba(61,214,255,.06));border:1px solid rgba(124,108,255,.4)}
.xb-v25-next .hd{display:flex;align-items:center;gap:6px;font-size:10.6px;font-weight:780;color:#cfc7ff;letter-spacing:.02em}
.xb-v25-next .hd .sp{display:flex}
.xb-v25-next .hd .time{margin-left:auto;display:flex;align-items:center;gap:3px;font-weight:600;color:var(--xb-text-3);font-size:9.8px;letter-spacing:0}
.xb-v25-next .ttl{font-size:16px;font-weight:800;color:var(--xb-text);line-height:1.35}
.xb-v25-next .pl{font-size:11.8px;line-height:1.62;color:var(--xb-text-2)}
.xb-v25-next .why{font-size:10.8px;line-height:1.55;color:var(--xb-text-3)}
.xb-v25-next .steps{list-style:none;margin:2px 0;padding:0;display:flex;flex-direction:column;gap:4px}
.xb-v25-next .steps li{display:flex;gap:6px;align-items:flex-start;font-size:11.2px;line-height:1.55;color:var(--xb-text-2)}
.xb-v25-next .steps li .n{flex:none;width:17px;height:17px;border-radius:6px;background:rgba(124,108,255,.25);color:#d9d3ff;font-size:9.6px;font-weight:800;display:flex;align-items:center;justify-content:center;margin-top:1px}
.xb-v25-next .done{display:flex;align-items:flex-start;gap:5px;font-size:10.8px;line-height:1.55;color:#a5efcd}
.xb-v25-next .acts{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px}
.xb-v25-terms{border-top:1px dashed var(--xb-line);padding-top:7px;margin-top:2px}
.xb-v25-terms summary{display:flex;align-items:center;gap:5px;cursor:pointer;font-size:10.8px;font-weight:700;color:var(--xb-text-2);list-style:none}
.xb-v25-terms summary::-webkit-details-marker{display:none}
.xb-v25-terms summary .hint{font-size:9.8px;font-weight:500;color:var(--xb-text-4);margin-left:2px}
.xb-v25-terms .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:7px}
.xb-v25-terms .t{display:flex;flex-direction:column;gap:1px;font-size:10px;line-height:1.5;color:var(--xb-text-3);background:var(--xb-surface);border:1px solid var(--xb-line);border-radius:9px;padding:5px 7px}
.xb-v25-terms .t b{color:var(--xb-text-2);font-size:10.4px}
.xb-opt-get{display:flex;gap:5px;align-items:flex-start;font-size:11.4px;line-height:1.55;color:var(--xb-text-2);margin-top:5px}
.xb-opt-get .ic{display:flex;color:#8ff0c4;margin-top:1px}
.xb-opt-done{display:flex;gap:5px;align-items:flex-start;font-size:11px;line-height:1.55;color:#a5efcd}
.xb-opt-done .ic{display:flex;margin-top:1px}
@media (max-width:620px){.xb-v25-scores{grid-template-columns:1fr}.xb-v25-terms .grid{grid-template-columns:1fr}}

/* 浅色主题对比度修正 */
body:not([data-ds-dark-theme]) .xb-root .xb-hero .eyebrow{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-hero .eyebrow .spark{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-hero .as{color:#3b4660}
body:not([data-ds-dark-theme]) .xb-root .xb-hero-meta .mi{color:#475467}
body:not([data-ds-dark-theme]) .xb-root .xb-hero-meta .mi b{color:#101828}
body:not([data-ds-dark-theme]) .xb-root .xb-rolepill .ra,
body:not([data-ds-dark-theme]) .xb-root .xb-role-av,
body:not([data-ds-dark-theme]) .xb-root .xb-role-tile .a,
body:not([data-ds-dark-theme]) .xb-root .xb-disagree .view .ra{filter:brightness(.72) saturate(1.4)}
body:not([data-ds-dark-theme]) .xb-root .xb-rolepill{color:#344054}
body:not([data-ds-dark-theme]) .xb-root .xb-prob.high .sev{color:#b3243f}
body:not([data-ds-dark-theme]) .xb-root .xb-prob.medium .sev{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-issue.high .sevtag{color:#b3243f}
body:not([data-ds-dark-theme]) .xb-root .xb-issue.medium .sevtag{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-next .nt{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-sec.green .si{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-sec.rose .si{color:#b3243f}
body:not([data-ds-dark-theme]) .xb-root .xb-sec.amber .si{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-sec.violet .si{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-strength .ci{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-role-head .ri{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-disagree .dt .di{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-role-props .rp .ic{color:#a16207}
body:not([data-ds-dark-theme]) .xb-root .xb-issue .isug .ic{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-strs .s .ic{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-tour-hero .sub{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-tour-sec{color:#667085}
body:not([data-ds-dark-theme]) .xb-root .xb-empty .art{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-v25-eye,body:not([data-ds-dark-theme]) .xb-root .xb-v25-now .badge,body:not([data-ds-dark-theme]) .xb-root .xb-v25-step.now .stl,body:not([data-ds-dark-theme]) .xb-root .xb-v25-next .hd{color:#5a49d8}
body:not([data-ds-dark-theme]) .xb-root .xb-v25-now{background:rgba(255,255,255,.55)}
body:not([data-ds-dark-theme]) .xb-root .xb-v25-next .done,body:not([data-ds-dark-theme]) .xb-root .xb-opt-get .ic,body:not([data-ds-dark-theme]) .xb-root .xb-opt-done{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-v25-score .pill.good{color:#0b7d52}
body:not([data-ds-dark-theme]) .xb-root .xb-v25-score .pill.ok{color:#8a5300}
body:not([data-ds-dark-theme]) .xb-root .xb-v25-score .pill.todo{color:#b3243f}
`;

    /* 样式挂载：每个面板各注入一份（React 19 支持 style 标签；dangerouslySetInnerHTML 避免大段转义开销） */
    function StyleTag() {
      return h('style', { 'data-xb-ui': '4.0.0', dangerouslySetInnerHTML: { __html: CSS } });
    }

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
    function dateTimeOf(iso) {
      const t = Date.parse(iso || '');
      if (!t) return '';
      const d = new Date(t);
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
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
        return `${kind} ${label}`.trim();
      }
      if (hit.kind === 'region') return '区域（未命中按钮/文字节点）';
      return hit.note || '区域';
    }
    function hitNode(hit) {
      if (!hit || hit.kind !== 'element') return '';
      return hit.path || hit.name || '';
    }
    function fmtRect(rect, px) {
      if (!rect) return '';
      const cx = Math.round((Number(rect.x || 0) + Number(rect.w || 0) / 2) * 100);
      const cy = Math.round((Number(rect.y || 0) + Number(rect.h || 0) / 2) * 100);
      const w = Math.round(Number(rect.w || 0) * 100);
      const h = Math.round(Number(rect.h || 0) * 100);
      let s = `中心 (${cx}%, ${cy}%) · 占画面 ${w}%×${h}%`;
      if (px && px.w) s += ` · 约 ${Math.round(px.w)}×${Math.round(px.h)} px`;
      return s;
    }
    function shortFile(p, dir) {
      let s = String(p || '').replace(/\\/g, '/').trim();
      const d = String(dir || '').replace(/\\/g, '/').replace(/\/+$/, '');
      if (d && s.indexOf(d + '/') === 0) s = s.slice(d.length + 1);
      if (s.indexOf('/') === 0) {
        const parts = s.split('/').filter(Boolean);
        s = parts.slice(-3).join('/');
        if (s.length > 46) s = '…/' + s.slice(-40);
      }
      return s || p || '';
    }
    function absUrl(base, p) { if (!p) return ''; if (/^https?:\/\//i.test(p)) return p; return base + p; }
    function catTone(cat) {
      const c = String(cat || '');
      if (cat === '关卡' || cat === '玩法') return 'violet';
      if (cat === '美术' || cat === '交互' || cat === '引导') return 'amber';
      if (cat === '发布') return 'green';
      if (cat === '系统') return 'blue';
      if (cat === '质量' || cat === '技术') return 'cyan';
      return 'gray';
    }
    function sevOf(s) { return s === 'high' ? 'high' : s === 'low' ? 'low' : 'medium'; }
    function scoreTone(score) {
      const n = Number(score);
      if (!Number.isFinite(n)) return { color: '#8b7bff', label: '—' };
      if (n >= 80) return { color: '#3ddc97', label: 'good' };
      if (n >= 60) return { color: '#ffb84d', label: 'mid' };
      return { color: '#ff7b93', label: 'low' };
    }

    /* ============================== 角色元数据 ============================== */
    const ROLE_DEFS = [
      { id: 'level', keys: ['关卡与玩法设计师', '关卡与玩法', '关卡'], label: '关卡与玩法', short: '关卡', icon: 'layers', color: '#b3a7ff', bg: 'rgba(139,123,255,.2)' },
      { id: 'systems', keys: ['系统与数值设计师', '系统与数值', '系统'], label: '系统与数值', short: '系统', icon: 'sliders', color: '#8bd3ff', bg: 'rgba(61,180,255,.18)' },
      { id: 'player', keys: ['玩家体验官', '玩家体验', '玩家'], label: '玩家体验', short: '玩家', icon: 'heart', color: '#8ff0c4', bg: 'rgba(61,220,151,.18)' },
      { id: 'art', keys: ['美术与 UI 审片', '美术与 UI', '美术'], label: '美术与 UI', short: '美术', icon: 'palette', color: '#ffd18c', bg: 'rgba(255,184,77,.18)' },
      { id: 'qa', keys: ['QA 与发布风险', 'QA 与风险', 'QA'], label: 'QA 与风险', short: 'QA', icon: 'shield', color: '#ffb3c0', bg: 'rgba(255,123,147,.18)' },
    ];
    function roleMeta(r) {
      const name = typeof r === 'string' ? r : ((r && (r.name || r.role)) || '');
      const id = r && r.id;
      const found = ROLE_DEFS.find((d) => d.id === id || d.keys.some((k) => name.includes(k)));
      return found || { id: 'other', label: name || '角色', short: name ? name.slice(0, 2) : '角色', icon: 'users', color: '#c9d1e3', bg: 'rgba(255,255,255,.1)' };
    }
    function roleInitial(name) { return String(name || '?').trim().slice(0, 1) || '?'; }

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
      const latestIdRef = useRef('');
      const pinnedRef = useRef(null);
      const projectIdRef = useRef(null);
      const aliveRef = useRef(true);

      useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);

      const pullReview = useCallback(async (b, st, id) => {
        if (!st || !st.project) return;
        try {
          const qs = new URLSearchParams({ sessionId: String(sessionId), project: st.project.id });
          if (id) qs.set('id', id);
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
          reviewIdRef.current = null; latestIdRef.current = ''; pinnedRef.current = null;
          if (aliveRef.current) { setReview(null); setReviews([]); }
        }
        stateRef.current = st;
        if (aliveRef.current) { setState(st); setPhase('ready'); setError(null); }
        if (st.project) {
          try { localStorage.setItem(LS.project(sessionId), st.project.id); } catch (e) { /* ignore */ }
          if (st.review) {
            const latest = st.review.id;
            const prevLatest = latestIdRef.current;
            latestIdRef.current = latest;
            if (!reviewIdRef.current || (latest !== prevLatest)) {
              pinnedRef.current = null;
              await pullReview(baseRef.current, st);
            }
          } else if (reviewIdRef.current) {
            reviewIdRef.current = null; latestIdRef.current = ''; pinnedRef.current = null;
            if (aliveRef.current) { setReview(null); setReviews([]); }
          }
        } else if (reviewIdRef.current) {
          reviewIdRef.current = null; latestIdRef.current = ''; pinnedRef.current = null;
          if (aliveRef.current) { setReview(null); setReviews([]); }
        }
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
            pinnedRef.current = null;
            reviewIdRef.current = j.review.id;
            latestIdRef.current = j.review.id;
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

      const loadReview = useCallback(async (id) => {
        if (!baseRef.current || !stateRef.current || !stateRef.current.project) return null;
        const target = id || latestIdRef.current;
        if (!target) return null;
        try {
          pinnedRef.current = target && latestIdRef.current && target !== latestIdRef.current ? target : null;
          await pullReview(baseRef.current, stateRef.current, target);
          return target;
        } catch (e) { if (aliveRef.current) setError(String((e && e.message) || e)); return null; }
      }, [pullReview]);

      const selectProject = useCallback(async (projectId) => {
        if (!baseRef.current) return;
        try {
          await apiJson(baseRef.current, '/api/select-project', { method: 'POST', body: { sessionId: String(sessionId), projectId } });
          try { localStorage.setItem(LS.project(sessionId), projectId); } catch (e) { /* ignore */ }
          projectIdRef.current = null;
          reviewIdRef.current = null; latestIdRef.current = ''; pinnedRef.current = null;
          await refresh();
        } catch (e) { if (aliveRef.current) setError(String((e && e.message) || e)); }
      }, [ctx, sessionId, refresh]);

      const call = useCallback(async (path, body, { busy = null, timeout = 0 } = {}) => {
        if (!baseRef.current) throw new Error('工作台服务尚未就绪');
        if (busy && aliveRef.current) setActionBusy(busy);
        try { return await apiJson(baseRef.current, path, { method: 'POST', body, timeout }); }
        finally { if (busy && aliveRef.current) setActionBusy(null); }
      }, []);

      return { base, state, review, reviews, phase, error, actionBusy, refresh, runReview, loadReview, selectProject, call, setActionBusy, pinnedRef, latestIdRef };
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

    /* ============================== 共享组件 ============================== */
    function ProjectSwitcher({ state, project, onSelect, disabled, t }) {
      const [open, setOpen] = useState(false);
      const [q, setQ] = useState('');
      const wrapRef = useRef(null);
      const projects = (state && Array.isArray(state.projects)) ? state.projects : [];
      const filtered = useMemo(() => {
        const s = q.trim().toLowerCase();
        if (!s) return projects;
        return projects.filter((p) => `${p.title} ${p.engine} ${p.genre || ''} ${p.dir || ''}`.toLowerCase().includes(s));
      }, [projects, q]);
      useEffect(() => {
        if (!open) return undefined;
        const onDoc = (ev) => { try { if (wrapRef.current && ev.target && !wrapRef.current.contains(ev.target)) setOpen(false); } catch (e) {} };
        const onKey = (ev) => { if (ev.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDoc, true);
        window.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDoc, true); window.removeEventListener('keydown', onKey); };
      }, [open]);
      useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
      const close = () => { setOpen(false); setQ(''); };
      const pick = (id) => { if (id === project.id) { close(); return; } close(); onSelect(id); };
      if (!project) return null;
      const engCls = project.engine === 'cocos' ? 'cocos' : (project.engine === 'godot' ? 'godot' : 'html');
      const engLabel = tx(t, 'proj.engine.' + (project.engine === 'cocos' ? 'cocos' : (project.engine === 'godot' ? 'godot' : 'html')));
      const meta = [
        project.runtime === 'generic-cocos' ? 'Cocos 通用' : engLabel,
        project.genre && project.genre !== 'unknown' ? project.genre : null,
        project.levels ? tx(t, 'proj.levels', { n: project.levels }) : null,
        project.orientation === 'portrait' ? '9:16' : (project.orientation === 'landscape' ? '16:9' : null),
      ].filter(Boolean);
      return h('div', { className: 'xb-proj-wrap', ref: wrapRef },
        h('button', {
          type: 'button', className: 'xb-proj' + (open ? ' open' : ''),
          onClick: () => { if (!disabled) { setOpen((v) => !v); setQ(''); } }, disabled: !!disabled,
          'aria-haspopup': 'listbox', 'aria-expanded': open, title: project.dir || project.title,
        },
          h('span', { className: 'xb-eng ' + engCls }, h(Icon, { name: project.engine === 'cocos' ? 'box' : (project.engine === 'godot' ? 'sparkles' : 'code'), size: 15 })),
          h('span', { className: 'xb-proj-info' },
            h('span', { className: 'xb-proj-name' }, h('span', { className: 't' }, project.title || project.name || '未命名工程')),
            h('span', { className: 'xb-proj-meta' },
              meta.map((m, i) => h(React.Fragment, { key: i }, i ? h('span', { className: 'sep' }) : null, h('span', { className: 'mo' }, m))),
            ),
          ),
          h('span', { className: 'xb-proj-chev' }, h(Icon, { name: 'chevronDown', size: 15 })),
        ),
        open ? h('div', { className: 'xb-menu xb-proj-menu', role: 'listbox', 'aria-label': tx(t, 'proj.switch') },
          projects.length > 5 ? h('div', { className: 'xb-menu-search' }, h(Icon, { name: 'search', size: 13 }), h('input', { autoFocus: true, value: q, placeholder: tx(t, 'proj.search'), onChange: (e) => setQ(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter' && filtered[0]) pick(filtered[0].id); } })) : null,
          h('div', { className: 'xb-menu-list' },
            filtered.length ? filtered.map((p) => h('button', {
              key: p.id, type: 'button', role: 'option', 'aria-selected': p.id === project.id,
              className: 'xb-proj-row' + (p.id === project.id ? ' on' : ''), onClick: () => pick(p.id),
            },
              h('span', { className: 'xb-eng ' + (p.engine === 'cocos' ? 'cocos' : (p.engine === 'godot' ? 'godot' : 'html')), style: { width: 26, height: 26, borderRadius: 8 } }, h(Icon, { name: p.engine === 'cocos' ? 'box' : (p.engine === 'godot' ? 'sparkles' : 'code'), size: 13 })),
              h('span', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 } },
                h('span', { className: 'row-t' }, p.title),
                h('span', { className: 'row-m' }, [tx(t, 'proj.engine.' + (p.engine === 'cocos' ? 'cocos' : (p.engine === 'godot' ? 'godot' : 'html'))), p.genre && p.genre !== 'unknown' ? p.genre : null, p.levels ? tx(t, 'proj.levels', { n: p.levels }) : null].filter(Boolean).join(' · ')),
              ),
              p.id === project.id ? h('span', { className: 'chk' }, h(Icon, { name: 'check', size: 14 })) : null,
            )) : h('div', { className: 'xb-menu-empty' }, '没有匹配的工程'),
          ),
          h('div', { className: 'xb-menu-foot' },
            h(Icon, { name: 'layers', size: 11 }),
            h('span', null, tx(t, 'proj.count', { n: projects.length })),
            h('span', { className: 'path', title: state.workspace || '' }, state.workspace || ''),
          ),
        ) : null,
      );
    }

    function FeatureTour({ t, onClose, onReload }) {
      const feats = [
        { n: '01', icon: 'monitor', tone: 'violet', key: 'f1' },
        { n: '02', icon: 'target', tone: 'cyan', key: 'f2' },
        { n: '03', icon: 'wandSpark', tone: 'gold', key: 'f3' },
        { n: '04', icon: 'users', tone: 'violet', key: 'f4' },
        { n: '05', icon: 'video', tone: 'rose', key: 'f5' },
        { n: '06', icon: 'sparkles', tone: 'gold', key: 'f6' },
      ];
      const tones = {
        violet: { background: 'rgba(139,123,255,.2)', color: '#cfc7ff', border: '1px solid rgba(139,123,255,.35)' },
        cyan: { background: 'rgba(61,214,255,.15)', color: '#9be9ff', border: '1px solid rgba(61,214,255,.3)' },
        gold: { background: 'rgba(255,184,77,.18)', color: '#ffd18c', border: '1px solid rgba(255,184,77,.34)' },
        rose: { background: 'rgba(255,123,147,.16)', color: '#ffb3c0', border: '1px solid rgba(255,123,147,.32)' },
        green: { background: 'rgba(61,220,151,.16)', color: '#8ff0c4', border: '1px solid rgba(61,220,151,.3)' },
      };
      const shortcuts = [
        ['⌥', '⌘', '↩', tx(t, 'tour.sc1')],
        ['⌘', '\\', null, tx(t, 'tour.sc2')],
        ['⌥', '⌘', 'B', tx(t, 'tour.sc3')],
        ['Esc', null, null, tx(t, 'tour.sc4')],
        ['⌘', '↵', null, tx(t, 'tour.sc5')],
      ];
      return h('div', { className: 'xb-modal help', onPointerDown: (e) => { if (e.target === e.currentTarget) onClose && onClose(); } },
        h('div', { className: 'xb-tour-card', role: 'dialog', 'aria-label': tx(t, 'tour.title') },
          h('div', { className: 'xb-tour-hero' },
            h('div', { className: 'row' },
              h(BrandMark, { size: 42 }),
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('div', { className: 'ttl' }, tx(t, 'tour.title')),
                h('div', { className: 'sub' }, tx(t, 'tour.sub')),
              ),
              h('button', { className: 'xb-close', onClick: onClose, title: tx(t, 'common.close') }, h(Icon, { name: 'x', size: 15 })),
            ),
            h('div', { className: 'intro' }, tx(t, 'tour.intro')),
          ),
          h('div', { className: 'xb-tour-body' },
            h('div', { className: 'xb-tour-sec' }, h(Icon, { name: 'rocket', size: 12 }), tx(t, 'tour.featureList'), h('span', { className: 'line' })),
            h('div', { className: 'xb-tour-grid' },
              feats.map((f) => h('div', { key: f.key, className: 'xb-feat' },
                h('span', { className: 'fi', style: tones[f.tone] }, h(Icon, { name: f.icon, size: 17 })),
                h('span', { className: 'fc' },
                  h('span', { className: 'ft' }, h('span', { className: 'no' }, f.n), tx(t, 'tour.' + f.key + '.t')),
                  h('span', { className: 'fd' }, tx(t, 'tour.' + f.key + '.d')),
                  h('span', { className: 'fh' }, h(Icon, { name: 'arrowRight', size: 10 }), tx(t, 'tour.' + f.key + '.h')),
                ),
              )),
            ),
            h('div', { className: 'xb-tour-sec' }, h(Icon, { name: 'gamepad', size: 12 }), tx(t, 'tour.shortcuts'), h('span', { className: 'line' })),
            h('div', { className: 'xb-shortcuts' },
              shortcuts.map(([a, b, c, label], i) => h('span', { key: i, className: 'xb-sc' },
                h('span', { className: 'keys' }, h(Kbd, null, a), b ? h(Kbd, null, b) : null, c ? h(Kbd, null, c) : null),
                label,
              )),
            ),
            h('div', { className: 'xb-tour-note' }, h(Icon, { name: 'lightbulb', size: 14 }), h('span', null, tx(t, 'tour.note'))),
          ),
          h('div', { className: 'xb-tour-foot' },
            h('span', { className: 'ver' }, h(BrandMark, { size: 16 }), tx(t, 'tour.version')),
            h('span', { className: 'sp' }),
            onReload ? h('button', { className: 'xb-btn sm ghost', onClick: onReload, title: tx(t, 'preview.reloadPageDesc') }, h(Icon, { name: 'refresh', size: 12 }), tx(t, 'tour.refresh')) : null,
            h('button', { className: 'xb-btn sm primary', onClick: onClose }, h(Icon, { name: 'check', size: 13 }), tx(t, 'tour.gotit')),
          ),
        ),
      );
    }

    function ScoreRing({ score }) {
      const tone = scoreTone(score);
      const n = Number(score);
      const val = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
      const r = 24, c = 2 * Math.PI * r;
      return h('div', { className: 'xb-ring', title: String(score) },
        h('svg', { width: 56, height: 56, viewBox: '0 0 56 56' },
          h('circle', { cx: 28, cy: 28, r, fill: 'none', stroke: 'rgba(255,255,255,.1)', strokeWidth: 4 }),
          h('circle', { cx: 28, cy: 28, r, fill: 'none', stroke: tone.color, strokeWidth: 4, strokeLinecap: 'round', strokeDasharray: `${(val / 100) * c} ${c}`, style: { transition: 'stroke-dasharray .5s ease' } }),
        ),
        h('span', { className: 'sc', style: { color: tone.color } }, Number.isFinite(n) ? String(Math.round(n)) : '—'),
        h('span', { className: 'of' }, '/100'),
      );
    }

    /* ============================== 预览面板子组件 ============================== */
    const QUICK_CHIPS = [
      ['bigger', 'star'],
      ['color', 'palette'],
      ['copy', 'text'],
      ['size', 'expand'],
      ['simplify', 'minusCircle'],
      ['what', 'helpCircle'],
    ];

    function QuickSteps({ t, elapsed }) {
      const steps = [
        [0, 'preview.quickStep1', 1.6],
        [1, 'preview.quickStep2', 4.0],
        [2, 'preview.quickStep3', 6.0],
        [3, 'preview.quickStep4', 1e9],
        [4, 'preview.quickStep5', 1e9],
      ];
      let activeIdx = 0;
      for (let i = 0; i < steps.length; i++) { if (elapsed < steps[i][2]) { activeIdx = i; break; } activeIdx = i; }
      return h('div', { className: 'steps' },
        steps.map(([i, key, th], idx) => {
          const done = elapsed >= th && th < 1e9;
          const active = idx === activeIdx;
          return h('div', { key: key, className: 'xb-qstep' + (done ? ' done' : active ? ' active' : '') },
            h('span', { className: 'n' }, done ? h(Icon, { name: 'check', size: 11 }) : (idx + 1)),
            h('span', { className: 'stx' }, tx(t, key)),
            h('span', { className: 'sst' }, done ? tx(t, 'common.done') : active ? tx(t, 'common.doing') : tx(t, 'common.wait')),
          );
        }),
      );
    }

    function SelectionSheet({ t, dialog, instr, setInstr, dialogError, localBusy, actionBusy, quickRunning, quickElapsed, onClose, onReselect, onCopy, onDraft, onQuick, onSend, onTour }) {
      const scene = (dialog && dialog.status && dialog.status.sceneLabel) || '—';
      const node = hitNode(dialog && dialog.hit);
      const canEdit = !localBusy && !actionBusy;
      const addChip = (k) => {
        const phrase = tx(t, 'preview.chip.' + k + 'Text');
        setInstr((v) => {
          const cur = String(v || '').trim();
          if (!cur) return phrase;
          if (cur.includes(phrase)) return cur;
          return cur + '；' + phrase;
        });
      };
      return h('div', { className: 'xb-modal sheet', onPointerDown: (e) => { if (e.target === e.currentTarget && !localBusy && !quickRunning) onClose(); } },
        h('div', { className: 'xb-sheet', role: 'dialog', 'aria-label': tx(t, 'preview.selectionTitle') },
          h('div', { className: 'xb-sheet-head' },
            h('span', { className: 'xb-ttl-ico' + (quickRunning ? ' gold' : '') }, h(Icon, { name: quickRunning ? 'wandSpark' : 'target', size: 17 })),
            h('div', { className: 'xb-ttl-stack' },
              h('div', { className: 't' }, quickRunning ? tx(t, 'preview.selectionQuick') : tx(t, 'preview.selectionTitle')),
              h('div', { className: 's' }, quickRunning ? tx(t, 'preview.selectionQuickHint') : tx(t, 'preview.selectionSub')),
            ),
            quickRunning ? null : h('button', { className: 'xb-close', title: tx(t, 'common.close'), onClick: () => { if (!localBusy) onClose(); } }, h(Icon, { name: 'x', size: 15 })),
          ),
          quickRunning ? h('div', { className: 'xb-sheet-body' },
            h('div', { className: 'xb-quick' },
              h('div', { className: 'orb' }, h('span', { className: 'r1' }), h('span', { className: 'r2' }), h('span', { className: 'core' }, h(Icon, { name: 'wandSpark', size: 22 }))),
              h('div', { className: 'qt' }, tx(t, 'preview.quickRunning'), h('span', { className: 'tm' }, quickElapsed + 's')),
              h('div', { className: 'qd' }, tx(t, 'preview.quickRunningDesc')),
              h(QuickSteps, { t, elapsed: quickElapsed }),
              h('div', { className: 'xb-progress qbar' }, h('i')),
              h('div', { className: 'qnote' }, tx(t, 'preview.quickFlowNote')),
            ),
          ) : h(React.Fragment, null,
            h('div', { className: 'xb-sheet-body' },
              h('div', { className: 'xb-sel-grid' },
                h('div', { className: 'xb-shot' },
                  h('div', { className: 'xb-shot-frame' }, dialog.cropDataUrl ? h('img', { src: dialog.cropDataUrl, alt: '选区截图' }) : h('span', { className: 'noimg' }, tx(t, 'preview.noFiles'))),
                  h('div', { className: 'xb-shot-cap', title: dialog.pngPath || '' }, h(Icon, { name: 'image', size: 11 }), dialog.pngPath ? dialog.pngPath.split('/').slice(-1)[0] : tx(t, 'preview.selectionShot')),
                ),
                h('div', { className: 'xb-facts' },
                  h('div', { className: 'xb-fact' },
                    h('span', { className: 'fi' }, h(Icon, { name: 'monitor', size: 13 })),
                    h('span', { className: 'fc' }, h('span', { className: 'fk' }, tx(t, 'preview.selectionScene')), h('div', { className: 'fv' }, scene)),
                  ),
                  h('div', { className: 'xb-fact' },
                    h('span', { className: 'fi' }, h(Icon, { name: 'target', size: 13 })),
                    h('span', { className: 'fc' },
                      h('span', { className: 'fk' }, tx(t, 'preview.selectionHit')),
                      h('div', { className: 'fv' }, hitText(dialog.hit), node ? h('div', null, h('span', { className: 'xb-sel-node', title: node }, node)) : null),
                    ),
                  ),
                  h('div', { className: 'xb-fact' },
                    h('span', { className: 'fi' }, h(Icon, { name: 'expand', size: 13 })),
                    h('span', { className: 'fc' }, h('span', { className: 'fk' }, tx(t, 'preview.selectionRegion')), h('div', { className: 'fv', style: { fontVariantNumeric: 'tabular-nums' } }, fmtRect(dialog.rect, dialog.pixel))),
                  ),
                ),
              ),
              h('div', { className: 'xb-field' },
                h('div', { className: 'xb-field-head' },
                  h('span', { className: 'lb' }, tx(t, 'preview.selectionInstrLabel')),
                  h('span', { className: 'hint' }, h(Kbd, null, '⌘'), h(Kbd, null, '↵'), tx(t, 'preview.selectionInstrHint')),
                ),
                h('textarea', {
                  className: 'xb-instr', value: instr, onChange: (e) => setInstr(e.target.value),
                  placeholder: tx(t, 'preview.selectionInstr'), disabled: !!localBusy, rows: 3,
                  onKeyDown: (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); onSend(); } },
                }),
                h('div', { className: 'xb-chips' },
                  QUICK_CHIPS.map(([k, ic]) => h('button', {
                    key: k, type: 'button', className: 'xb-chip', disabled: !!localBusy, onClick: () => addChip(k),
                  }, h(Icon, { name: ic, size: 11 }), tx(t, 'preview.chip.' + k))),
                ),
              ),
              h('div', { className: 'xb-modes' },
                h('div', { className: 'xb-mode send' }, h('span', { className: 'mi' }, h(Icon, { name: 'send', size: 13 })), h('span', { className: 'mc' }, h('div', { className: 'mt' }, tx(t, 'preview.mode.send.t')), h('div', { className: 'md' }, tx(t, 'preview.mode.send.d')))),
                h('div', { className: 'xb-mode quick' }, h('span', { className: 'mi' }, h(Icon, { name: 'wandSpark', size: 13 })), h('span', { className: 'mc' }, h('div', { className: 'mt' }, tx(t, 'preview.mode.quick.t')), h('div', { className: 'md' }, tx(t, 'preview.mode.quick.d')))),
                h('div', { className: 'xb-mode draft' }, h('span', { className: 'mi' }, h(Icon, { name: 'arrowRight', size: 13 })), h('span', { className: 'mc' }, h('div', { className: 'mt' }, tx(t, 'preview.mode.draft.t')), h('div', { className: 'md' }, tx(t, 'preview.mode.draft.d')))),
              ),
              dialogError ? h('div', { className: 'xb-errbox' + (dialogError.code === 'NEED_SPEC_UPDATE' || dialogError.code === 'NEED_AGENT' ? ' warn' : '') },
                h('div', { className: 'eh' }, h('span', { className: 'ic' }, h(Icon, { name: 'alert', size: 15 })), h('span', null, dialogError.title || tx(t, 'preview.quickFail'))),
                dialogError.message ? h('div', { className: 'em' }, dialogError.message) : null,
                dialogError.hint ? h('div', { className: 'ex' }, dialogError.hint) : null,
                dialogError.detail ? h('div', { className: 'efoot' }, h('span', { className: 'badge ' + (dialogError.detailBad ? 'bad' : 'ok') }, h(Icon, { name: 'checkCircle', size: 12 }), dialogError.detail)) : null,
                h('div', { className: 'efoot' },
                  dialogError.canUseAgent ? h('button', { className: 'xb-btn xs violet', disabled: !!localBusy, onClick: onSend }, h(Icon, { name: 'send', size: 11 }), tx(t, 'preview.quickUseAgent')) : null,
                  dialogError.code && dialogError.code !== 'NEED_SPEC_UPDATE' && dialogError.code !== 'NEED_AGENT' ? h('button', { className: 'xb-btn xs', disabled: !!localBusy || !!actionBusy, onClick: onQuick }, h(Icon, { name: 'refresh', size: 11 }), tx(t, 'preview.quickRetry')) : null,
                ),
              ) : null,
            ),
            h('div', { className: 'xb-sheet-foot' },
              h('div', { className: 'foot-left' },
                h('button', { className: 'xb-btn sm ghost', disabled: !!localBusy, title: tx(t, 'preview.selectionReselect'), onClick: onReselect }, h(Icon, { name: 'select', size: 12 }), tx(t, 'preview.selectionReselect')),
                h('button', { className: 'xb-btn sm ghost', disabled: !!localBusy, title: tx(t, 'preview.selectionCopy'), onClick: onCopy }, h(Icon, { name: 'copy', size: 12 }), tx(t, 'preview.selectionCopy')),
                h('button', { className: 'xb-btn sm ghost', title: tx(t, 'tour.featureList'), onClick: onTour }, h(Icon, { name: 'book', size: 12 })),
              ),
              h('div', { className: 'foot-right' },
                h('button', { className: 'xb-btn sm', disabled: !canEdit, title: tx(t, 'preview.selectionDraftHint'), onClick: onDraft }, h(Icon, { name: 'arrowRight', size: 12 }), localBusy === 'draft' ? '放入中…' : tx(t, 'preview.selectionDraft')),
                h('button', { className: 'xb-btn sm violet', disabled: !canEdit, title: tx(t, 'preview.selectionQuickHint'), onClick: onQuick }, h(Icon, { name: 'wandSpark', size: 12 }), tx(t, 'preview.selectionQuick')),
                h('button', { className: 'xb-btn sm primary', disabled: !canEdit, title: tx(t, 'preview.selectionSendHint'), onClick: onSend }, h(Icon, { name: localBusy === 'send' ? 'loader' : 'send', size: 12, spin: localBusy === 'send' }), localBusy === 'send' ? '发送中…' : tx(t, 'preview.selectionSend')),
              ),
            ),
          ),
        ),
      );
    }

    function VideoReviewPanel({ t, review, video, loading, onReview, actionBusy }) {
      if (loading) {
        return h('div', { className: 'xb-scan' },
          h('span', { className: 'scanico' }, h(Icon, { name: 'scan', size: 20 })),
          h('div', { className: 't' }, tx(t, 'preview.video.scanTitle')),
          h('div', { className: 'd' }, tx(t, 'preview.video.scanDesc')),
          h('div', { className: 'xb-progress', style: { width: 200 } }, h('i')),
        );
      }
      if (!review) {
        return h('div', { className: 'xb-scan' },
          h('span', { className: 'scanico' }, h(Icon, { name: 'sparkles', size: 20 })),
          h('div', { className: 't' }, tx(t, 'preview.video.noReview')),
          h('div', { className: 'd' }, tx(t, 'preview.video.noReviewDesc')),
          h('button', { className: 'xb-btn sm violet', disabled: !!actionBusy, onClick: onReview }, h(Icon, { name: 'sparkles', size: 12 }), tx(t, 'preview.video.aiReview')),
        );
      }
      const score = review.score;
      const verdict = review.verdict || 'polish';
      const verdictTone = verdict === 'keep' ? 'green' : verdict === 'rework' ? 'red' : 'amber';
      const issues = Array.isArray(review.issues) ? review.issues : [];
      const suggestions = Array.isArray(review.suggestions) ? review.suggestions : [];
      const strengths = Array.isArray(review.strengths) ? review.strengths : [];
      const src = review.source === 'heuristic' ? tx(t, 'preview.video.reviewSource.heuristic') : (review.model ? modelShort(review.model) : '');
      return h('div', { className: 'xb-rev' },
        h('div', { className: 'xb-rev-head' },
          score != null ? h(ScoreRing, { score }) : null,
          h('div', { className: 'xb-rev-ttl' },
            h('div', { className: 't' },
              h(Icon, { name: 'sparkles', size: 14, style: { color: '#cfc7ff' } }),
              tx(t, 'preview.video.reviewTitle'),
              h('span', { className: 'xb-tag ' + verdictTone }, tx(t, 'preview.video.verdict.' + verdict)),
            ),
            h('div', { className: 's' },
              src ? h('span', null, src) : null,
              review.reviewedAt ? h(React.Fragment, null, h('span', null, '·'), h('span', null, timeAgo(review.reviewedAt) + ' · ' + clockOf(review.reviewedAt))) : null,
              review.ms ? h(React.Fragment, null, h('span', null, '·'), h('span', null, Math.round(review.ms / 1000) + 's')) : null,
            ),
          ),
        ),
        h('div', { className: 'xb-rev-body' },
          review.summary ? h('div', { className: 'xb-rev-sum' }, review.summary) : null,
          issues.length ? h('div', { className: 'xb-rev-sec' },
            h('div', { className: 'sh' }, h(Icon, { name: 'alertCircle', size: 12 }), tx(t, 'preview.video.issues'), h('span', { className: 'n' }, issues.length)),
            issues.map((it, i) => h('div', { key: i, className: 'xb-issue ' + sevOf(it.severity) },
              h('span', { className: 'sev' }),
              h('div', { className: 'ic2' },
                h('div', { className: 'ih' },
                  it.area ? h('span', { className: 'area' }, it.area) : null,
                  h('span', { className: 'sevtag' }, tx(t, 'guide.sev.' + sevOf(it.severity))),
                  h('span', null, it.issue || ''),
                ),
                it.evidence ? h('div', { className: 'iev' }, it.evidence) : null,
                it.suggestion ? h('div', { className: 'isug' }, h('span', { className: 'ic' }, h(Icon, { name: 'arrowRight', size: 11 })), h('span', null, it.suggestion)) : null,
              ),
            )),
          ) : null,
          suggestions.length ? h('div', { className: 'xb-rev-sec' },
            h('div', { className: 'sh' }, h(Icon, { name: 'lightbulb', size: 12 }), tx(t, 'preview.video.suggestions'), h('span', { className: 'n' }, suggestions.length)),
            suggestions.map((s, i) => h('div', { key: i, className: 'xb-sug' },
              h('span', { className: 'n' }, i + 1),
              h('span', null, s.priority ? h('span', { className: 'xb-tag gray', style: { marginRight: 5, height: 18, fontSize: 9.8 } }, s.priority) : null, s.title ? h('b', null, s.title) : null, s.detail ? h('span', null, (s.title ? ' — ' : '') + s.detail) : null),
            )),
          ) : null,
          strengths.length ? h('div', { className: 'xb-rev-sec' },
            h('div', { className: 'sh' }, h(Icon, { name: 'checkCircle', size: 12 }), tx(t, 'preview.video.strengths'), h('span', { className: 'n' }, strengths.length)),
            h('div', { className: 'xb-strs' }, strengths.map((s, i) => h('span', { key: i, className: 's' }, h('span', { className: 'ic' }, h(Icon, { name: 'check', size: 10 })), h('span', null, s)))),
          ) : null,
        ),
      );
    }

    function VideoModal({ t, videos, videoIdx, setVideoIdx, project, base, onClose, onRecord, onReview, loading, actionBusy, recWithReview, onToggleRecWithReview }) {
      const list = Array.isArray(videos) ? videos : [];
      const v = list[Math.min(videoIdx, Math.max(0, list.length - 1))] || null;
      const mediaBase = v && base && project ? `${base}/media/${project.id}/videos/${v.id}/` : '';
      const files = (v && v.files) || {};
      const review = v && v.review ? v.review : null;
      return h('div', { className: 'xb-modal', onPointerDown: (e) => { if (e.target === e.currentTarget) onClose(); } },
        h('div', { className: 'xb-card', role: 'dialog', 'aria-label': tx(t, 'preview.video.title') },
          h('div', { className: 'xb-card-head' },
            h('span', { className: 'xb-ttl-ico gold' }, h(Icon, { name: 'film', size: 17 })),
            h('div', { className: 'xb-ttl-stack' },
              h('div', { className: 't' }, tx(t, 'preview.video.title'), v ? h('span', { className: 'xb-tag gray' }, `L${v.level || '?'} · ${v.seconds || '?'}s`) : null),
              h('div', { className: 's' }, tx(t, 'preview.video.sub')),
            ),
            h('button', { className: 'xb-close', onClick: onClose, title: tx(t, 'common.close') }, h(Icon, { name: 'x', size: 15 })),
          ),
          h('div', { className: 'xb-card-body' },
            !v ? h('div', { className: 'xb-vempty' },
              h('span', { className: 'art' }, h(Icon, { name: 'film', size: 30 })),
              h('div', { className: 't', style: { fontSize: 14.5, fontWeight: 760, color: 'var(--xb-text)' } }, tx(t, 'preview.video.none')),
              h('div', { className: 'd', style: { fontSize: 11.8, color: 'var(--xb-text-3)', maxWidth: 380, lineHeight: 1.6 } }, tx(t, 'preview.video.noneDesc')),
              h('div', { className: 'xb-vsteps' },
                h('div', { className: 'xb-vstep' }, h('b', null, '1'), '自动进关卡演示真实玩法'),
                h('div', { className: 'xb-vstep' }, h('b', null, '2'), '录 5 / 8 / 12 秒 → MP4 / GIF / 分镜'),
                h('div', { className: 'xb-vstep' }, h('b', null, '3'), '多模态 AI 审片：评分 / 问题 / 建议'),
              ),
              h('div', { style: { display: 'flex', gap: 7, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 } },
                h('button', { className: 'xb-btn gold sm', disabled: !!actionBusy, onClick: () => onRecord(8) }, h(Icon, { name: 'video', size: 13 }), tx(t, 'preview.video.recordNow')),
                h('label', { className: 'ck', style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.2, color: 'var(--xb-text-2)', fontWeight: 600, cursor: 'pointer' } },
                  h('input', { type: 'checkbox', checked: !!recWithReview, onChange: (e) => onToggleRecWithReview && onToggleRecWithReview(e.target.checked), style: { accentColor: '#7c6cff', width: 13, height: 13, margin: 0 } }),
                  h(Icon, { name: 'sparkles', size: 12, style: { color: '#ffd18c' } }), tx(t, 'preview.recordReviewOpt')),
              ),
            ) : h(React.Fragment, null,
              list.length > 1 ? h('div', { className: 'xb-vtabs' },
                list.map((item, i) => h('button', {
                  key: item.id, type: 'button', className: 'xb-vtab' + (i === Math.min(videoIdx, list.length - 1) ? ' on' : ''), onClick: () => setVideoIdx(i),
                },
                  item.files && item.files.poster ? h('img', { src: `${base}/media/${project.id}/videos/${item.id}/${item.files.poster}`, alt: '' }) : h('span', { style: { width: 48, height: 28, borderRadius: 6, background: '#000', display: 'block' } }),
                  h('span', null,
                    h('span', { className: 'vt', style: { display: 'block' } }, `L${item.level || '?'} · ${item.seconds || '?'}s`),
                    h('span', { className: 'vs', style: { display: 'block' } }, timeAgo(item.createdAt)),
                  ),
                )),
              ) : null,
              h('div', { className: 'xb-player' },
                h('video', {
                  key: v.id,
                  src: files.mp4 ? mediaBase + files.mp4 : (files.webm ? mediaBase + files.webm : ''),
                  poster: files.poster ? mediaBase + files.poster : undefined,
                  controls: true, autoPlay: true, loop: true, muted: true, playsInline: true,
                }),
              ),
              h('div', { className: 'xb-vmeta' },
                v.level != null ? h('span', { className: 'mchip' }, h(Icon, { name: 'layers', size: 11 }), `第 ${v.level} 关`) : null,
                v.seconds ? h('span', { className: 'mchip' }, h(Icon, { name: 'clock', size: 11 }), `${v.seconds}s`) : null,
                v.recorder && v.recorder.canvas ? h('span', { className: 'mchip' }, h(Icon, { name: 'monitor', size: 11 }), `${v.recorder.canvas.w}×${v.recorder.canvas.h}`) : null,
                v.engine ? h('span', { className: 'mchip' }, h(Icon, { name: v.engine === 'cocos' ? 'box' : (v.engine === 'godot' ? 'sparkles' : 'code'), size: 11 }), v.engine === 'cocos' ? 'Cocos' : (v.engine === 'godot' ? 'Godot' : 'HTML')) : null,
                files.mp4 ? h('a', { className: 'vlink', href: mediaBase + files.mp4, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'external', size: 11 }), tx(t, 'preview.video.openMp4')) : null,
                files.gif ? h('a', { className: 'vlink', href: mediaBase + files.gif, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'image', size: 11 }), tx(t, 'preview.video.openGif')) : null,
                files.storyboard ? h('a', { className: 'vlink', href: mediaBase + files.storyboard, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'film', size: 11 }), tx(t, 'preview.video.storyboard')) : null,
                files.poster ? h('a', { className: 'vlink', href: mediaBase + files.poster, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'image', size: 11 }), tx(t, 'preview.video.poster')) : null,
                v.createdAt ? h('span', { className: 'time' }, h(Icon, { name: 'clock', size: 11 }), dateTimeOf(v.createdAt)) : null,
              ),
              h(VideoReviewPanel, { t, review, video: v, loading, onReview: () => onReview(v.id), actionBusy }),
            ),
          ),
          h('div', { className: 'xb-card-foot' },
            v ? h(React.Fragment, null,
              h('button', { className: 'xb-btn sm gold', disabled: !!actionBusy, onClick: () => onRecord(8) }, h(Icon, { name: 'video', size: 12 }), tx(t, 'preview.video.recordNow')),
              h('button', { className: 'xb-btn sm ghost', disabled: loading || !!actionBusy, onClick: () => onReview(v.id) }, h(Icon, { name: loading ? 'loader' : 'sparkles', size: 12, spin: loading }), loading ? tx(t, 'preview.video.reviewing') : tx(t, 'preview.video.aiReview')),
            ) : null,
            h('span', { className: 'xb-grow' }),
            h('button', { className: 'xb-btn sm ghost', onClick: onClose }, tx(t, 'common.close')),
          ),
        ),
      );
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
      const [recSeconds, setRecSeconds] = useState(8);
      const [recSecondsUsed, setRecSecondsUsed] = useState(8);
      const [videoOpen, setVideoOpen] = useState(false);
      const [videoIdx, setVideoIdx] = useState(0);
      const [videoLoading, setVideoLoading] = useState(false);
      const [quickResult, setQuickResult] = useState(null);
      const [quickElapsed, setQuickElapsed] = useState(0);
      const [localBusy, setLocalBusy] = useState(null);
      const [seenReview, setSeenReview] = useState(() => { try { return localStorage.getItem(LS.seenReview(sessionId)) || ''; } catch (e) { return ''; } });
      const [dismissed, setDismissed] = useState({});
      const [stageBox, setStageBox] = useState({ w: 0, h: 0 });
      const [tourOpen, setTourOpen] = useState(false);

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
        toastTimer.current = setTimeout(() => { if (aliveRef.current) setToast(null); }, 4200);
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

      useEffect(() => {
        pendingRef.current.clear();
        setShell({ ready: false, status: null, error: null });
        setHover(null); setDrag(null); setSelMode(false);
        setAutoOn(false);
        dragRef.current = null;
      }, [iframeSrc]);

      useEffect(() => {
        setSelMode(false); setDialog(null); setDialogError(null); setHover(null); setDrag(null);
        setQuickResult(null); setAutoOn(false); setDevice('auto'); setVideoOpen(false); setRecordMenu(false); setMoreMenu(false); setVideoIdx(0);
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

      useEffect(() => {
        if (!reviewMeta || !reviewMeta.id) return;
        if (prevReviewRef.current && prevReviewRef.current !== reviewMeta.id) {
          setDismissed((d) => ({ ...d, review: false }));
        }
        prevReviewRef.current = reviewMeta.id;
      }, [reviewMeta]);

      useEffect(() => {
        if (!autoOn || !shell.status) return;
        if (shell.status.scene === 'result') { setAutoOn(false); try { postShell('auto', { on: false }).catch(() => {}); } catch (e) { /* ignore */ } }
      }, [autoOn, shell.status, postShell]);

      useEffect(() => {
        // 在引导面板里看过新评审后，预览面板的「导师已更新」横幅也随之消失（共享 localStorage 标记）
        const iv = setInterval(() => {
          try {
            const s = localStorage.getItem(LS.seenReview(sessionId)) || '';
            setSeenReview((cur) => (cur === s ? cur : s));
          } catch (e) { /* ignore */ }
        }, 1600);
        return () => clearInterval(iv);
      }, [sessionId]);

      const quickRunning = actionBusy === 'quick';
      useEffect(() => {
        if (!quickRunning) { setQuickElapsed(0); return undefined; }
        const t0 = Date.now();
        const iv = setInterval(() => { if (aliveRef.current) setQuickElapsed(Math.floor((Date.now() - t0) / 1000)); }, 500);
        return () => clearInterval(iv);
      }, [quickRunning]);

      /* ---------- 预览选区 ---------- */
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
        setVideoOpen(false);
        try {
          const r = await call('/api/video', { sessionId: String(sessionId), projectId: project.id, seconds, review: false }, { busy: 'video', timeout: 0 });
          if (r && r.ok && r.video) {
            setVideoIdx(0);
            setVideoOpen(true);
            showToast(tx(t, 'preview.recordDone'), 'ok');
            await refresh();
            if (withReview) {
              setVideoLoading(true);
              try {
                const rv = await call('/api/video/review', { sessionId: String(sessionId), projectId: project.id, videoId: r.video.id }, { timeout: 0 });
                if (rv && rv.ok) { showToast(tx(t, 'preview.video.reviewDone'), 'ok'); await refresh(); }
                else showToast((rv && rv.error) || tx(t, 'preview.video.reviewFail'), 'err');
              } catch (e) { showToast((e && e.message) || tx(t, 'preview.video.reviewFail'), 'err'); }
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
          if (r && r.ok) { showToast(tx(t, 'preview.video.reviewDone'), 'ok'); await refresh(); }
          else showToast((r && r.error) || tx(t, 'preview.video.reviewFail'), 'err');
        } catch (e) { showToast((e && e.message) || tx(t, 'preview.video.reviewFail'), 'err'); }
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
            if (aliveRef.current) { setDialog(null); setDialogError(null); setQuickResult({ ...r, at: Date.now() }); setDismissed((d) => ({ ...d, quick: false })); }
            showToast(tx(t, 'preview.quickResult'), 'ok');
            await refresh();
          } else {
            const code = (r && r.code) || 'E_FAIL';
            let title = tx(t, 'preview.quickFail');
            if (code === 'NEED_SPEC_UPDATE' || code === 'NEED_AGENT') title = tx(t, 'preview.quickNeedSpec');
            const detail = r && r.rollback ? tx(t, 'preview.quickRolledBack') : (r && r.restored ? (r.restored.ok === false ? tx(t, 'preview.quickRolledBackFail') : tx(t, 'preview.quickRolledBack')) : '');
            if (aliveRef.current) setDialogError({ title, message: (r && r.error) || '', hint: (r && (r.hint || r.specHint)) || '', detail, detailBad: !!(r && r.restored && r.restored.ok === false), code, canUseAgent: true });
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
          if (tourOpen) { setTourOpen(false); return; }
          if (actionBusy === 'quick' || localBusy) return;
          if (videoOpen) { setVideoOpen(false); return; }
          if (recordMenu) { setRecordMenu(false); return; }
          if (moreMenu) { setMoreMenu(false); return; }
          if (dialog) { setDialog(null); setDialogError(null); return; }
          if (selMode) { setSelMode(false); setHover(null); setDrag(null); dragRef.current = null; }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [actionBusy, localBusy, videoOpen, recordMenu, moreMenu, dialog, selMode, tourOpen]);

      /* ---------- 点击外部关闭菜单 ---------- */
      useEffect(() => {
        if (!recordMenu && !moreMenu) return undefined;
        const onDoc = (ev) => {
          try {
            if (ev.target && ev.target.closest && ev.target.closest('.xb-pop, .xb-rec-btn, .xb-more-btn')) return;
          } catch (e) { /* ignore */ }
          setRecordMenu(false); setMoreMenu(false);
        };
        document.addEventListener('mousedown', onDoc, true);
        return () => document.removeEventListener('mousedown', onDoc, true);
      }, [recordMenu, moreMenu]);

      /* ---------- 派生数据 ---------- */
      const aspect = device === 'landscape' ? 16 / 9 : device === 'portrait' ? 9 / 16 : (project && project.orientation === 'portrait' ? 9 / 16 : 16 / 9);
      const pad = stageBox.w && stageBox.w < 420 ? 18 : 34; // noop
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
      const showStale = !!(project && (project.engine === 'cocos' || project.engine === 'godot') && project.staleBuild);
      const videos = (state && Array.isArray(state.videos)) ? state.videos : [];
      const selRect = drag || null;
      const selHint = hover ? tx(t, 'preview.hintHover', { name: (hover.label || hover.name || '元素') }) : tx(t, 'preview.hint');
      const sceneText = status.sceneLabel || (status.generic ? '运行中' : '加载中');
      const rawStatus = status.status || '';
      const statusText = rawStatus ? (tx(t, 'preview.status.' + rawStatus) || rawStatus) : '';
      const statusCls = /playing|won|lost|idle/.test(rawStatus) ? rawStatus : '';
      const quickResultBanner = quickResult && quickResult.ok && !dismissed.quick;
      const engLabel = project ? (project.engine === 'cocos' ? (project.runtime === 'generic-cocos' ? 'Cocos 通用' : 'Cocos') : (project.engine === 'godot' ? 'Godot' : 'HTML')) : '';
      const helpBtn = h('button', { type: 'button', className: 'xb-btn ghost sm', title: tx(t, 'tour.featureList'), onClick: () => setTourOpen(true) },
        h(Icon, { name: 'book', size: 13 }), h('span', { className: 'xb-lbl-full' }, tx(t, 'tour.featureList')), h('span', { className: 'xb-lbl-short' }, '导览'));

      const markSeenReview = () => {
        if (reviewMeta && reviewMeta.id) {
          setSeenReview(reviewMeta.id);
          try { localStorage.setItem(LS.seenReview(sessionId), reviewMeta.id); } catch (e) { /* ignore */ }
        }
        setDismissed((d) => ({ ...d, review: true }));
      };

      const appbar = (sub, actions) => h('div', { className: 'xb-appbar' },
        h('div', { className: 'xb-brandrow' },
          h(BrandMark, { size: 32 }),
          h('div', { className: 'xb-brandtext' },
            h('div', { className: 't' }, tx(t, 'app.previewTitle')),
            h('div', { className: 's' }, tx(t, 'app.previewSub')),
          ),
        ),
        h('div', { className: 'xb-appbar-actions' }, actions),
      );

      const tourNode = tourOpen ? h(FeatureTour, { t, onClose: () => setTourOpen(false), onReload: () => { try { window.location.reload(); } catch (e) {} } }) : null;

      /* ---------- 加载 / 错误 / 空态 ---------- */
      if (phase === 'loading' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          appbar(null),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'art', style: { background: 'transparent', border: '0', boxShadow: 'none' } },
              h('span', { style: { position: 'absolute', inset: -12, borderRadius: 30, border: '1.5px solid transparent', borderTopColor: '#9c8dff', animation: 'xbOrbit 1.3s linear infinite' } }),
              h(BrandMark, { size: 56 }),
            ),
            h('div', { className: 't' }, '正在连接游戏工作台…'),
            h('div', { className: 'd' }, '正在发现本机预览服务与工作区工程'),
          ),
        );
      }
      if (phase === 'error' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          appbar(null, helpBtn),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'art rose' }, h(Icon, { name: 'alertCircle', size: 30 })),
            h('div', { className: 't' }, '工作台暂时连不上'),
            h('div', { className: 'd' }, error || '请确认小宝游戏引擎插件已启用，或刷新页面重试。'),
            h('div', { className: 'acts' },
              h('button', { className: 'xb-btn primary', onClick: () => refresh() }, h(Icon, { name: 'refresh', size: 13 }), tx(t, 'common.retry')),
              h('button', { className: 'xb-btn ghost', onClick: () => { try { window.location.reload(); } catch (e) {} } }, h(Icon, { name: 'refresh', size: 13 }), tx(t, 'preview.reloadPage')),
            ),
          ),
          tourNode,
        );
      }
      if (state && !project) {
        const ws = state.workspace || workspaceOf(ctx, sessionId) || '';
        const feats = [
          { icon: 'monitor', tone: 'violet', key: 'f1' }, { icon: 'target', tone: 'cyan', key: 'f2' },
          { icon: 'wandSpark', tone: 'gold', key: 'f3' }, { icon: 'users', tone: 'violet', key: 'f4' },
          { icon: 'video', tone: 'rose', key: 'f5' }, { icon: 'sparkles', tone: 'gold', key: 'f6' },
        ];
        const toneMap = {
          violet: { background: 'rgba(139,123,255,.2)', color: '#cfc7ff', border: '1px solid rgba(139,123,255,.35)' },
          cyan: { background: 'rgba(61,214,255,.15)', color: '#9be9ff', border: '1px solid rgba(61,214,255,.3)' },
          gold: { background: 'rgba(255,184,77,.18)', color: '#ffd18c', border: '1px solid rgba(255,184,77,.34)' },
          rose: { background: 'rgba(255,123,147,.16)', color: '#ffb3c0', border: '1px solid rgba(255,123,147,.32)' },
        };
        return h('div', { className: 'xb-root' }, h(StyleTag),
          appbar(null, helpBtn),
          h('div', { className: 'xb-welcome' },
            h('div', { className: 'xb-welcome-hero' },
              h(BrandMark, { size: 40 }),
              h('div', { className: 'wt' },
                h('div', { className: 't' }, tx(t, 'preview.noProject.title')),
                h('div', { className: 'd' }, tx(t, 'preview.noProject.desc')),
              ),
            ),
            h('div', { className: 'xb-welcome-grid' },
              feats.map((f) => h('div', { key: f.key, className: 'xb-wfeat' },
                h('span', { className: 'fi', style: toneMap[f.tone] }, h(Icon, { name: f.icon, size: 15 })),
                h('span', null, h('div', { className: 'ft' }, tx(t, 'tour.' + f.key + '.t')), h('div', { className: 'fd' }, tx(t, 'tour.' + f.key + '.d'))),
              )),
            ),
            h('div', { className: 'xb-welcome-cta' },
              h('div', { className: 'row' },
                h('button', {
                  className: 'xb-btn violet', style: { height: 36 },
                  onClick: () => {
                    const text = tx(t, 'preview.noProject.draft');
                    const ok = insertDraft(ctx, sessionId, text);
                    if (ok) showToast(tx(t, 'preview.draftDone'), 'ok'); else { copyText(text); showToast(tx(t, 'preview.draftCopied'), 'ok'); }
                  },
                }, h(Icon, { name: 'sparkles', size: 14 }), tx(t, 'preview.noProject.cta')),
                h('button', { className: 'xb-btn ghost', style: { height: 36 }, onClick: () => setTourOpen(true) }, h(Icon, { name: 'book', size: 13 }), tx(t, 'tour.featureList')),
              ),
              h('div', { className: 'tip', style: { fontSize: 11.2, lineHeight: 1.6, color: 'var(--xb-text-3)' } }, tx(t, 'preview.noProject.tip')),
              ws ? h('div', { className: 'ws' }, h(Icon, { name: 'layers', size: 11 }), tx(t, 'preview.workspace'), h('code', null, ws)) : null,
            ),
          ),
          tourNode,
        );
      }
      if (state && project && !project.hasBuild) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          appbar(null, h(React.Fragment, null,
            h('button', { type: 'button', className: 'xb-btn violet sm', onClick: openGuide }, h(Icon, { name: 'sparkles', size: 13 }), h('span', { className: 'xb-lbl-full' }, tx(t, 'preview.aiGuide')), h('span', { className: 'xb-lbl-short' }, 'AI')),
            helpBtn,
          )),
          h('div', { className: 'xb-context' }, h(ProjectSwitcher, { state, project, onSelect: selectProject, disabled: false, t })),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'art amber' }, h(Icon, { name: 'hammer', size: 30 })),
            h('div', { className: 't' }, tx(t, 'preview.notBuilt.title')),
            h('div', { className: 'd' }, tx(t, 'preview.notBuilt.desc')),
            h('div', { className: 'tip' }, tx(t, 'preview.notBuilt.hint')),
            actionBusy === 'build' ? h('div', { style: { width: 'min(280px, 80%)', marginTop: 4 } },
              h('div', { className: 'xb-inline-banner', style: { justifyContent: 'center', marginBottom: 7 } }, h(Spinner, { size: 14 }), tx(t, 'preview.building')),
              h('div', { className: 'xb-progress' }, h('i')),
            ) : h('div', { className: 'acts' },
              h('button', { className: 'xb-btn primary lg', disabled: !!actionBusy || !!localBusy, onClick: doRebuild }, h(Icon, { name: 'hammer', size: 14 }), tx(t, 'preview.notBuilt.btn')),
              h('button', { className: 'xb-btn ghost', onClick: openGuide }, h(Icon, { name: 'sparkles', size: 13 }), tx(t, 'preview.aiGuide')),
              h('button', { className: 'xb-btn ghost', onClick: () => setTourOpen(true) }, h(Icon, { name: 'book', size: 13 }), tx(t, 'tour.featureList')),
            ),
          ),
          tourNode,
        );
      }

      const showStageVeil = (!!actionBusy && actionBusy !== 'review') && !(dialog && quickRunning);
      const veilKind = actionBusy === 'build' ? 'build' : actionBusy === 'video' ? 'video' : null;
      const buildSteps = ['Cocos CLI 构建', '运行时仿真', '浏览器验收', '视觉 / Bot / 审计'];

      return h('div', { className: 'xb-root' }, h(StyleTag),
        /* AppBar */
        appbar(null, h(React.Fragment, null,
          h('button', {
            type: 'button', className: 'xb-btn violet sm', onClick: openGuide, title: tx(t, 'preview.aiGuide'), style: { position: 'relative' },
          }, h(Icon, { name: 'sparkles', size: 13 }), h('span', { className: 'xb-lbl-full' }, tx(t, 'preview.aiGuide')), h('span', { className: 'xb-lbl-short' }, '引导'),
            hasNewReview ? h('span', { style: { width: 6, height: 6, borderRadius: 99, background: '#7dffb0', marginLeft: 1, boxShadow: '0 0 0 2px rgba(125,255,176,.25)' } }) : null),
          helpBtn,
        )),
        /* 工程上下文 */
        h('div', { className: 'xb-context' },
          h(ProjectSwitcher, { state, project, onSelect: selectProject, disabled: actionBusy === 'build' || actionBusy === 'quick' || actionBusy === 'video', t }),
        ),
        /* 工具栏 */
        h('div', { className: 'xb-tools' },
          h('div', { className: 'xb-seg' },
            h('button', {
              type: 'button', className: 'xb-segbtn' + (selMode ? ' on' : ''), disabled: !live || !!localBusy || !!actionBusy || !!dialog,
              title: tx(t, 'preview.select'),
              onClick: () => { if (!live) { showToast(tx(t, 'preview.shellNotReady'), 'err'); return; } setSelMode((v) => !v); setHover(null); setDrag(null); setDialogError(null); },
            }, h(Icon, { name: selMode ? 'x' : 'target', size: 13 }), selMode ? tx(t, 'preview.select.on') : tx(t, 'preview.select')),
            h('button', {
              type: 'button', className: 'xb-segbtn' + (autoOn ? ' on green' : ''), disabled: !live || !!actionBusy || !!localBusy || !!dialog,
              title: tx(t, 'preview.auto'), onClick: toggleAuto,
            }, h(Icon, { name: autoOn ? 'stop' : 'play', size: 11 }), h('span', { className: 'xb-lbl-full' }, autoOn ? tx(t, 'preview.auto.on') : tx(t, 'preview.auto')), h('span', { className: 'xb-lbl-short' }, autoOn ? tx(t, 'preview.auto.on') : tx(t, 'preview.autoShort'))),
          ),
          h('div', { className: 'xb-tools-extra' },
          h('button', {
            type: 'button', className: 'xb-btn sm opt', disabled: !!actionBusy || !!localBusy || !!(state.busy && (state.busy.edit || state.busy.build)),
            title: tx(t, 'preview.rebuildLong'), onClick: doRebuild,
          }, h(Icon, { name: actionBusy === 'build' ? 'loader' : 'hammer', size: 13, spin: actionBusy === 'build' }), h('span', { className: 'xb-lbl-full' }, tx(t, 'preview.rebuild')), h('span', { className: 'xb-lbl-short' }, tx(t, 'preview.rebuildShort'))),
          h('div', { className: 'xb-rec-wrap', style: { position: 'relative', display: 'inline-flex' } },
            h('button', {
              type: 'button', className: 'xb-btn sm opt xb-rec-btn' + (recordMenu ? ' on gold' : ''), disabled: !!actionBusy || !!localBusy,
              title: tx(t, 'preview.recordMenu'), onClick: () => { setRecordMenu((v) => !v); setMoreMenu(false); },
            }, h(Icon, { name: 'video', size: 13 }), h('span', { className: 'xb-lbl-full' }, tx(t, 'preview.record')), h('span', { className: 'xb-lbl-short' }, tx(t, 'preview.record'))),
            recordMenu ? h('div', { className: 'xb-pop xb-rec-pop' },
              h('div', { className: 'xb-pop-title' }, h(Icon, { name: 'video', size: 12 }), tx(t, 'preview.recordMenu')),
              h('div', { className: 'xb-rec-grid' },
                [5, 8, 12].map((s) => h('button', {
                  key: s, type: 'button', className: 'xb-rec-card' + (recSeconds === s ? ' on' : ''), onClick: () => setRecSeconds(s),
                },
                  s === 8 ? h('span', { className: 'star' }, '推荐') : null,
                  h('span', { className: 's' }, s + 's'),
                  h('span', { className: 'h' }, tx(t, 'preview.recordSecHint.' + s)),
                )),
              ),
              h('label', { className: 'ck' },
                h('input', { type: 'checkbox', checked: recWithReview, onChange: (e) => setRecWithReview(e.target.checked) }),
                h(Icon, { name: 'sparkles', size: 12, style: { color: '#ffd18c' } }),
                tx(t, 'preview.recordReviewOpt'),
              ),
              h('div', { className: 'xb-pop-note' }, tx(t, 'preview.recordAutoNote')),
              h('div', { className: 'xb-pop-actions' },
                h('button', { type: 'button', className: 'xb-btn sm gold', style: { flex: 1 }, disabled: !!actionBusy || !!localBusy, onClick: () => doRecord(recSeconds, recWithReview) },
                  h(Icon, { name: 'video', size: 13 }), tx(t, 'preview.recordStart') + ' · ' + recSeconds + 's'),
              ),
            ) : null,
          ),
          h('button', {
            type: 'button', className: 'xb-btn sm opt', disabled: !!actionBusy, title: tx(t, 'preview.video'),
            onClick: () => { setVideoIdx(0); setVideoOpen(true); },
          }, h(Icon, { name: 'film', size: 13 }), h('span', { className: 'xb-lbl-full' }, tx(t, 'preview.video')), h('span', { className: 'xb-lbl-short' }, tx(t, 'preview.video')), videos.length ? h('span', { className: 'cnt' }, String(videos.length)) : null),
          ),
          h('div', { className: 'xb-more-wrap', style: { position: 'relative', display: 'inline-flex', marginLeft: 'auto' } },
            h('button', {
              type: 'button', className: 'xb-btn sm iconbtn xb-more-btn' + (moreMenu ? ' on' : ''), disabled: !!actionBusy && actionBusy !== 'build',
              'data-tip': tx(t, 'preview.more'), title: tx(t, 'preview.more'), onClick: () => { setMoreMenu((v) => !v); setRecordMenu(false); },
            }, h(Icon, { name: 'more', size: 15 })),
            moreMenu ? h('div', { className: 'xb-pop', style: { minWidth: 260 } },
              h('div', { className: 'xb-pop-title' }, h(Icon, { name: 'monitor', size: 12 }), '视图'),
              h('button', { type: 'button', className: 'xb-pop-row', onClick: () => { setMoreMenu(false); setReloadNonce((n) => n + 1); showToast(tx(t, 'preview.reloadDone'), 'ok'); } },
                h('span', { className: 'icbox' }, h(Icon, { name: 'refresh', size: 13 })), h('span', null, tx(t, 'preview.reload'))),
              h('button', { type: 'button', className: 'xb-pop-row', onClick: () => { setMoreMenu(false); try { window.open(project.previewUrl + '?v=' + encodeURIComponent(buildStamp), '_blank', 'noopener'); } catch (e) {} } },
                h('span', { className: 'icbox' }, h(Icon, { name: 'external', size: 13 })), h('span', null, tx(t, 'preview.openBrowser'), h('span', { className: 'sub' }, tx(t, 'preview.openBrowserDesc')))),
              project.designerUrl ? h('button', {type:'button',className:'xb-pop-row',onClick:()=>{setMoreMenu(false);window.open(project.designerUrl,'_blank','noopener');}},
                h('span',{className:'icbox'},h(Icon,{name:'external',size:13})),h('span',null,'关卡编辑器',h('span',{className:'sub'},'改数值 · 独立试玩 · 导出改动'))) : null,
              h('div', { className: 'xb-pop-label' }, tx(t, 'preview.device')),
              h('div', { className: 'xb-seg-mini' },
                [['auto', tx(t, 'preview.device.auto')], ['landscape', tx(t, 'preview.device.landscape')], ['portrait', tx(t, 'preview.device.portrait')]].map(([val, lab]) => h('button', {
                  key: val, type: 'button', className: device === val ? 'on' : '', onClick: () => setDevice(val),
                }, lab)),
              ),
              h('div', { className: 'xb-pop-sep' }),
              h('button', { type: 'button', className: 'xb-pop-row', disabled: !!actionBusy || !!localBusy, onClick: () => { setMoreMenu(false); doRebuild(); } },
                h('span', { className: 'icbox' }, h(Icon, { name: 'hammer', size: 13 })), h('span', null, tx(t, 'preview.rebuildLong'), h('span', { className: 'sub' }, tx(t, 'preview.buildSteps')))),
              h('div', { className: 'xb-pop-sep' }),
              h('button', { type: 'button', className: 'xb-pop-row', onClick: () => { setMoreMenu(false); setTourOpen(true); } },
                h('span', { className: 'icbox' }, h(Icon, { name: 'book', size: 13 })), h('span', null, tx(t, 'tour.featureList'), h('span', { className: 'sub' }, '预览 / 选区 / 直接改 / 引导 / 视频 / 审片'))),
              h('button', { type: 'button', className: 'xb-pop-row', onClick: () => { try { window.location.reload(); } catch (e) {} } },
                h('span', { className: 'icbox' }, h(Icon, { name: 'refresh', size: 13 })), h('span', null, tx(t, 'preview.reloadPage'), h('span', { className: 'sub' }, tx(t, 'preview.reloadPageDesc')))),
              h('div', { className: 'xb-pop-foot' }, h(Icon, { name: 'gamepad', size: 11 }), '⌥⌘↩ 全屏右侧栏 · ⌘\\ 分屏'),
            ) : null,
          ),
        ),
        /* 横幅 */
        (hasNewReview || (showStale && actionBusy !== 'build') || actionBusy === 'build') ? h('div', { className: 'xb-banners' },
          hasNewReview ? h('div', { className: 'xb-banner violet' },
            h('span', { className: 'bi' }, h(Icon, { name: 'sparkles', size: 13 })),
            h('span', { className: 'bt' }, h('b', null, tx(t, 'preview.newReview')), '：' + (reviewMeta.headline || '')),
            h('button', { className: 'xb-btn xs violet', onClick: () => { markSeenReview(); openGuide(); } }, tx(t, 'preview.viewGuide')),
            h('button', { className: 'xb-btn xs ghost iconbtn', title: tx(t, 'common.close'), onClick: () => markSeenReview() }, h(Icon, { name: 'x', size: 11 })),
          ) : null,
          showStale && actionBusy !== 'build' ? h('div', { className: 'xb-banner warn' },
            h('span', { className: 'bi' }, h(Icon, { name: 'alert', size: 13 })),
            h('span', { className: 'bt' }, tx(t, 'preview.stale')),
            h('button', { className: 'xb-btn xs', onClick: doRebuild, disabled: !!actionBusy }, h(Icon, { name: 'hammer', size: 11 }), tx(t, 'preview.staleBtn')),
          ) : null,
          actionBusy === 'build' ? h('div', { className: 'xb-banner violet' },
            h('span', { className: 'bi' }, h(Spinner, { size: 13 })),
            h('span', { className: 'bt' }, tx(t, 'preview.building'), ' · ', tx(t, 'preview.buildSteps')),
            h('div', { className: 'xb-progress' }, h('i')),
          ) : null,
        ) : null,
        /* 舞台 */
        h('div', { className: 'xb-stage-wrap' },
          h('div', { className: 'xb-stage', ref: stageRef },
            h('div', { className: 'xb-frame' + (live ? ' ready' : ''), style: frameStyle },
              iframeSrc ? h('iframe', {
                ref: iframeRef, src: iframeSrc, title: '游戏预览', allow: 'autoplay; fullscreen; gamepad',
              }) : null,
              h('div', {
                ref: overlayRef,
                className: 'xb-overlay' + (selMode && !dialog ? ' selecting' : ''),
                onPointerDown: onOverlayDown, onPointerMove: onOverlayMove, onPointerUp: onOverlayUp, onPointerCancel: onOverlayUp, onPointerLeave: onOverlayLeave,
              },
                hover && hover.rect && selMode && !drag && !dialog ? h('div', { className: 'xb-hover', style: { left: (hover.rect.x * 100) + '%', top: (hover.rect.y * 100) + '%', width: (hover.rect.w * 100) + '%', height: (hover.rect.h * 100) + '%' } },
                  h('div', { className: 'xb-hover-tag', style: hover.rect.y < 0.085 ? { left: 0, top: '100%', marginTop: 5 } : { left: 0, bottom: '100%', marginBottom: 5 } },
                    h(Icon, { name: hover.button ? 'target' : 'layers', size: 11 }), hitText(hover), hover.label ? null : null),
                ) : null,
                selRect && (selRect.w > 0 || selRect.h > 0) ? h('div', { className: 'xb-drag', style: { left: (selRect.x * 100) + '%', top: (selRect.y * 100) + '%', width: (selRect.w * 100) + '%', height: (selRect.h * 100) + '%' } },
                  (selRect.w > 0.08 && selRect.h > 0.08) ? h('div', { className: 'xb-drag-size' }, Math.round(selRect.w * (status.W || 1280)) + '×' + Math.round(selRect.h * (status.H || 720))) : null,
                ) : null,
              ),
              selMode && !dialog ? h('div', { className: 'xb-selbar' },
                h('span', { className: 'ic' }, h(Icon, { name: 'target', size: 13 })),
                h('span', { className: 'txt' }, selHint),
                h('span', { className: 'kbdwrap' }, h(Kbd, null, 'Esc')),
                h('button', { type: 'button', className: 'exit', title: tx(t, 'preview.selExit'), onClick: () => { setSelMode(false); setHover(null); setDrag(null); dragRef.current = null; } }, h(Icon, { name: 'x', size: 11 })),
              ) : null,
              !live && !shell.error ? h('div', { className: 'xb-veil' },
                h('div', { className: 'logo' }, h('span', { className: 'ring' }), h('span', { className: 'ring r2' }), h(BrandMark, { size: 44 })),
                h('div', { className: 't' }, tx(t, 'preview.emptyGame')),
                h('div', { className: 'd' }, project.title + ' · ' + tx(t, 'preview.emptyGameSub')),
                h('div', { className: 'xb-progress' }, h('i')),
              ) : null,
              shell.error ? h('div', { className: 'xb-veil' },
                h('div', { className: 'err-ico' }, h(Icon, { name: 'alert', size: 24 })),
                h('div', { className: 't' }, tx(t, 'preview.gameError')),
                h('div', { className: 'd' }, shell.error),
                h('div', { className: 'acts' },
                  h('button', { type: 'button', className: 'xb-btn sm', onClick: () => setReloadNonce((n) => n + 1) }, h(Icon, { name: 'refresh', size: 12 }), tx(t, 'preview.retry')),
                  h('button', { type: 'button', className: 'xb-btn sm violet', onClick: doRebuild, disabled: !!actionBusy }, h(Icon, { name: 'hammer', size: 12 }), tx(t, 'preview.rebuildLong')),
                ),
              ) : null,
              showStageVeil && veilKind === 'build' ? h('div', { className: 'xb-veil' },
                h('div', { className: 'logo' }, h('span', { className: 'ring' }), h('span', { className: 'ring r2' }), h('span', { className: 'xb-brandmark', style: { width: 44, height: 44, borderRadius: 13 } }, h(Icon, { name: 'hammer', size: 20, style: { color: '#fff', position: 'relative', zIndex: 1 } }))),
                h('div', { className: 't' }, tx(t, 'preview.building')),
                h('div', { className: 'd' }, tx(t, 'preview.buildSteps')),
                h('div', { className: 'vsteps' }, buildSteps.map((s, i) => h(React.Fragment, { key: s }, i ? h('i', null, '→') : null, h('span', null, s))).filter(Boolean)),
                h('div', { className: 'xb-progress' }, h('i')),
              ) : null,
              showStageVeil && veilKind === 'video' ? h('div', { className: 'xb-veil' },
                h('div', { className: 'rec-hd' }, h('span', { className: 'rd' }), 'REC · ' + recSecondsUsed + 's'),
                h('div', { className: 't' }, tx(t, 'preview.recording', { s: recSecondsUsed })),
                h('div', { className: 'd' }, tx(t, 'preview.recordingDesc')),
                h('div', { className: 'xb-progress' }, h('i')),
              ) : null,
            ),
          ),
          /* 窄栏舞台内的「功能速览」提示卡（全屏时隐藏） */
          !selMode && !dialog ? h('div', { className: 'xb-stage-hints' },
            h('button', { type: 'button', className: 'xb-hintcard', disabled: !!actionBusy || !!localBusy, onClick: () => { if (!live) { showToast(tx(t, 'preview.shellNotReady'), 'err'); return; } setSelMode(true); setHover(null); setDrag(null); setDialogError(null); } },
              h('span', { className: 'hi', style: { background: 'rgba(61,214,255,.16)', color: '#9be9ff', border: '1px solid rgba(61,214,255,.32)' } }, h(Icon, { name: 'target', size: 14 })),
              h('span', { className: 'ht' }, h('span', { className: 'htt' }, tx(t, 'preview.select'), h('span', { className: 'hk' }, 'AI 直接改')), h('span', { className: 'htd' }, '点选按钮或拖拽框选任意区域，让 AI 只改这一块')),
              h('span', { className: 'hchev' }, h(Icon, { name: 'chevronRight', size: 13 })),
            ),
            h('button', { type: 'button', className: 'xb-hintcard', disabled: !!actionBusy || !!localBusy, onClick: openGuide },
              h('span', { className: 'hi', style: { background: 'rgba(139,123,255,.2)', color: '#cfc7ff', border: '1px solid rgba(139,123,255,.36)' } }, h(Icon, { name: 'sparkles', size: 14 })),
              h('span', { className: 'ht' }, h('span', { className: 'htt' }, tx(t, 'tab.guide'), reviewMeta && reviewMeta.headline ? h('span', { className: 'hk', style: { maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block', lineHeight: '16px' } }, reviewMeta.headline) : null), h('span', { className: 'htd' }, '5 个角色评审现状 → 3–5 个带步骤的下一步方案')),
              h('span', { className: 'hchev' }, h(Icon, { name: 'chevronRight', size: 13 })),
            ),
            h('button', { type: 'button', className: 'xb-hintcard', disabled: !!actionBusy || !!localBusy, onClick: () => { setVideoIdx(0); setVideoOpen(true); } },
              h('span', { className: 'hi', style: { background: 'rgba(255,184,77,.16)', color: '#ffd18c', border: '1px solid rgba(255,184,77,.34)' } }, h(Icon, { name: 'video', size: 14 })),
              h('span', { className: 'ht' }, h('span', { className: 'htt' }, tx(t, 'preview.video.title'), videos.length ? h('span', { className: 'hk' }, videos.length + ' 个') : null), h('span', { className: 'htd' }, '录制真实演示视频 → MP4 / GIF / 分镜 → AI 审片')),
              h('span', { className: 'hchev' }, h(Icon, { name: 'chevronRight', size: 13 })),
            ),
          ) : null,
          /* 快速修改结果浮卡 */
          quickResultBanner ? h('div', { className: 'xb-result' },
            h('span', { className: 'ri' }, h(Icon, { name: 'check', size: 17 })),
            h('div', { className: 'rc' },
              h('div', { className: 'rt' }, tx(t, 'preview.quickResult'), quickResult.ms ? h('span', { style: { fontSize: 10.4, fontWeight: 600, color: '#8fb3a8' } }, Math.round(quickResult.ms / 1000) + 's') : null),
              quickResult.summary ? h('div', { className: 'rd' }, quickResult.summary) : null,
              h('div', { className: 'rm' },
                (quickResult.files || []).map((f) => h('span', { key: f, className: 'm file' }, h(Icon, { name: 'code', size: 10 }), f)),
                quickResult.check && quickResult.check.checks && quickResult.check.checks.length ? h('span', { className: 'm' }, h(Icon, { name: 'checkCircle', size: 10 }), tx(t, 'preview.quickCheck') + ' ' + quickResult.check.checks.filter((x) => /:pass$/.test(x)).length + '/' + quickResult.check.checks.length) : null,
                quickResult.check && quickResult.check.runId ? h('span', { className: 'm' }, 'runId ' + quickResult.check.runId) : null,
              ),
            ),
            h('div', { className: 'acts' },
              h('button', { type: 'button', className: 'xb-btn xs violet', onClick: () => { setDismissed((d) => ({ ...d, quick: true })); openGuide(); } }, h(Icon, { name: 'sparkles', size: 11 }), tx(t, 'preview.quickGuide')),
              h('button', { type: 'button', className: 'xb-btn xs ghost iconbtn', title: tx(t, 'common.close'), onClick: () => setDismissed((d) => ({ ...d, quick: true })) }, h(Icon, { name: 'x', size: 11 })),
            ),
          ) : null,
          /* 状态栏 */
          h('div', { className: 'xb-statusbar' },
            h('span', { className: 'sb-dot ' + (live ? (autoOn ? 'busy' : '') : 'warn') }),
            h('span', { className: 'sb-scene' }, sceneText),
            statusText ? h('span', { className: 'sb-status ' + statusCls }, statusText) : null,
            status.paused ? h('span', { className: 'sb-status paused' }, '已暂停') : null,
            h('span', { className: 'sb-right' },
              autoOn ? h('span', { className: 'sb-chip auto' }, h('span', { className: 'xb-dot busy', style: { width: 5, height: 5 } }), tx(t, 'preview.status.auto')) : null,
              (status.W && status.H) ? h('span', { className: 'sb-chip' }, tx(t, 'preview.res', { w: status.W, h: status.H })) : null,
              status.fps ? h('span', { className: 'sb-chip' }, status.fps + ' ' + tx(t, 'preview.fps')) : null,
              (project.engine === 'cocos' || project.engine === 'godot') ? h('span', { className: 'sb-chip ' + (showStale ? 'warn' : 'built') }, h(Icon, { name: showStale ? 'alert' : 'check', size: 10 }), showStale ? tx(t, 'preview.staleTag') : tx(t, 'proj.built')) : null,
              h('span', { className: 'sb-chip live' }, h('span', { className: 'sb-dot' + (live ? '' : ' warn') }), tx(t, 'preview.live')),
            ),
          ),
          /* 选区卡片 */
          dialog ? h(SelectionSheet, {
            t, dialog, instr, setInstr, dialogError, localBusy, actionBusy, quickRunning, quickElapsed,
            onClose: () => { if (!localBusy && !quickRunning) { setDialog(null); setDialogError(null); } },
            onReselect: () => { setDialog(null); setDialogError(null); setSelMode(true); },
            onCopy: promptCopy, onDraft: () => promptSend('draft'), onQuick: runQuickEdit, onSend: () => promptSend('send'),
            onTour: () => setTourOpen(true),
          }) : null,
          /* 视频弹层 */
          videoOpen ? h(VideoModal, {
            t, videos, videoIdx, setVideoIdx, project, base, recWithReview,
            onToggleRecWithReview: (v) => setRecWithReview(v),
            onClose: () => { if (!actionBusy) setVideoOpen(false); },
            onRecord: (s) => doRecord(s, recWithReview),
            onReview: (id) => doVideoReview(id),
            loading: videoLoading, actionBusy,
          }) : null,
          toast ? h('div', { className: 'xb-toast ' + (toast.kind || 'ok') + (videoOpen ? ' top' : '') },
            h('span', { className: 'ti' }, h(Icon, { name: toast.kind === 'err' ? 'alert' : (toast.kind === 'violet' ? 'sparkles' : (toast.kind === 'gold' ? 'video' : 'check')), size: 13 })),
            h('span', null, toast.text),
          ) : null,
        ),
        tourNode,
      );
    }

    /* ============================== AI 引导面板 ============================== */
    const FOCUS_PRESETS = [
      ['关卡节奏', '关卡节奏'], ['美术观感', '美术观感'], ['新手引导', '新手引导'], ['数值平衡', '数值平衡'], ['发布风险', '发布风险'],
    ];
    const FOCUS_PRESETS_EN = [
      ['Level pacing', 'Level pacing'], ['Art polish', 'Art polish'], ['Onboarding', 'Onboarding'], ['Balance', 'Balance'], ['Release risk', 'Release risk'],
    ];

    function GuideBody(props) {
      const { sessionId, t, ctx, openPreview } = props;
      const studio = useStudio(ctx, sessionId);
      const { base, state, review, reviews, phase, error, actionBusy, refresh, runReview, loadReview, selectProject, call } = studio;
      const project = state ? state.project : null;
      const [focus, setFocus] = useState('');
      const [toast, setToast] = useState(null);
      const [localBusy, setLocalBusy] = useState(null);
      const [sentOpts, setSentOpts] = useState({});
      const [expandedOpts, setExpandedOpts] = useState({});
      const [rolesOpen, setRolesOpen] = useState(false);
      const [justUpdated, setJustUpdated] = useState(false);
      const [autoBusy, setAutoBusy] = useState(false);
      const [autoOpt, setAutoOpt] = useState(true);
      const [historyOpen, setHistoryOpen] = useState(false);
      const [tourOpen, setTourOpen] = useState(false);
      const toastTimer = useRef(null);
      const prevReviewIdRef = useRef('');
      const prevLatestCreatedRef = useRef('');
      const mountedReviewRef = useRef(false);
      const aliveRef = useRef(true);
      const focusRef = useRef(null);

      useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; if (toastTimer.current) clearTimeout(toastTimer.current); }; }, []);
      const showToast = useCallback((text, kind = 'ok') => {
        if (!aliveRef.current) return;
        setToast({ text, kind });
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => { if (aliveRef.current) setToast(null); }, 4200);
      }, []);
      useEffect(() => { if (state && typeof state.autoReview === 'boolean') setAutoOpt(state.autoReview); }, [state && state.autoReview]);
      const reviewId = review ? review.id : '';
      useEffect(() => {
        if (!reviewId) return;
        try { localStorage.setItem(LS.seenReview(sessionId), reviewId); } catch (e) { /* ignore */ }
        setSentOpts({}); setExpandedOpts({}); setLocalBusy(null); setHistoryOpen(false);
        // 只有「最新评审」且 createdAt 比上次见到的最新评审更新时，才亮出「已更新」；
        // 回看历史评审不触发，回到最新也不会误报。
        const isLatest = review && studio.latestIdRef && review.id === studio.latestIdRef.current;
        if (isLatest) {
          const created = review.createdAt || '';
          if (prevLatestCreatedRef.current && created && Date.parse(created) > Date.parse(prevLatestCreatedRef.current)) {
            setJustUpdated(true);
            setTimeout(() => { if (aliveRef.current) setJustUpdated(false); }, 4600);
          }
          if (created) prevLatestCreatedRef.current = created;
        }
        prevReviewIdRef.current = reviewId;
        mountedReviewRef.current = true;
      }, [reviewId, sessionId]);

      useEffect(() => {
        if (!historyOpen) return undefined;
        const onDoc = (ev) => { try { if (ev.target && ev.target.closest && ev.target.closest('.xb-hist-menu, .xb-history-btn')) return; } catch (e) {} setHistoryOpen(false); };
        const onKey = (ev) => { if (ev.key === 'Escape') setHistoryOpen(false); };
        document.addEventListener('mousedown', onDoc, true); window.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDoc, true); window.removeEventListener('keydown', onKey); };
      }, [historyOpen]);

      const running = actionBusy === 'review' || !!(state && (state.reviewRunning || (state.busy && state.busy.review)));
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
          showToast(next ? tx(t, 'guide.autoOn') : tx(t, 'guide.autoOff'), 'ok');
        } catch (e) { showToast((e && e.message) || '设置失败', 'err'); }
        finally { if (aliveRef.current) setAutoBusy(false); }
      }, [project, autoBusy, call, sessionId, refresh, showToast, t]);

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

      const toggleExpand = (o) => setExpandedOpts((prev) => ({ ...prev, [o.id]: !(prev[o.id] !== undefined ? prev[o.id] : !!o.recommended) }));
      const openTour = () => setTourOpen(true);
      const helpBtn = h('button', { type: 'button', className: 'xb-btn ghost sm', title: tx(t, 'tour.featureList'), onClick: openTour }, h(Icon, { name: 'book', size: 13 }), h('span', { className: 'xb-lbl-full' }, tx(t, 'tour.featureList')), h('span', { className: 'xb-lbl-short' }, '导览'));
      const autoCtl = h('div', { className: 'xb-auto', title: tx(t, 'guide.autoReviewHint') },
        h('span', { className: 'xb-lbl-full' }, tx(t, 'guide.autoReview')),
        h(Switch, { checked: autoOpt, onChange: toggleAuto, disabled: !project || autoBusy, label: tx(t, 'guide.autoReview'), hint: tx(t, 'guide.autoReviewHint') }),
      );
      const tourNode = tourOpen ? h(FeatureTour, { t, onClose: () => setTourOpen(false), onReload: () => { try { window.location.reload(); } catch (e) {} } }) : null;
      const appbar = (actions) => h('div', { className: 'xb-appbar' },
        h('div', { className: 'xb-brandrow' },
          h(BrandMark, { size: 32 }),
          h('div', { className: 'xb-brandtext' },
            h('div', { className: 't' }, tx(t, 'app.guideTitle')),
            h('div', { className: 's' }, tx(t, 'app.guideSub')),
          ),
        ),
        h('div', { className: 'xb-appbar-actions' }, actions || React.Fragment),
      );
      const toastNode = toast ? h('div', { className: 'xb-toast ' + (toast.kind || 'ok') },
        h('span', { className: 'ti' }, h(Icon, { name: toast.kind === 'err' ? 'alert' : (toast.kind === 'violet' ? 'sparkles' : 'check'), size: 13 })),
        h('span', null, toast.text),
      ) : null;

      /* ---------- 加载 / 错误 / 无工程 ---------- */
      if (phase === 'loading' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          appbar(helpBtn),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'art', style: { background: 'transparent', border: '0', boxShadow: 'none' } },
              h('span', { style: { position: 'absolute', inset: -12, borderRadius: 30, border: '1.5px solid transparent', borderTopColor: '#9c8dff', animation: 'xbOrbit 1.3s linear infinite' } }),
              h(BrandMark, { size: 56 }),
            ),
            h('div', { className: 't' }, '正在连接 AI 开发引导…'),
            h('div', { className: 'd' }, '正在读取工作区工程与最近一次评审'),
          ),
        );
      }
      if (phase === 'error' && !state) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          appbar(helpBtn),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'art rose' }, h(Icon, { name: 'alertCircle', size: 30 })),
            h('div', { className: 't' }, '引导服务暂时连不上'),
            h('div', { className: 'd' }, error || '请确认小宝游戏引擎插件已启用，或刷新页面重试。'),
            h('div', { className: 'acts' },
              h('button', { className: 'xb-btn primary', onClick: () => refresh() }, h(Icon, { name: 'refresh', size: 13 }), tx(t, 'common.retry')),
              h('button', { className: 'xb-btn ghost', onClick: () => { try { window.location.reload(); } catch (e) {} } }, h(Icon, { name: 'refresh', size: 13 }), tx(t, 'preview.reloadPage')),
            ),
          ),
          tourNode,
        );
      }
      if (state && !project) {
        return h('div', { className: 'xb-root' }, h(StyleTag),
          appbar(h(React.Fragment, null, helpBtn)),
          h('div', { className: 'xb-empty' },
            h('div', { className: 'art' }, h(Icon, { name: 'sparkles', size: 30 })),
            h('div', { className: 't' }, tx(t, 'preview.noProject.title')),
            h('div', { className: 'd' }, tx(t, 'guide.empty.desc')),
            h('div', { className: 'acts' },
              h('button', { className: 'xb-btn violet', style: { height: 36 }, onClick: () => { const text = tx(t, 'preview.noProject.draft'); const ok = insertDraft(ctx, sessionId, text); if (!ok) copyText(text); showToast(ok ? tx(t, 'preview.draftDone') : tx(t, 'preview.draftCopied'), 'ok'); } }, h(Icon, { name: 'sparkles', size: 14 }), tx(t, 'preview.noProject.cta')),
              h('button', { className: 'xb-btn ghost', style: { height: 36 }, onClick: openPreview }, h(Icon, { name: 'monitor', size: 13 }), tx(t, 'tab.preview')),
              h('button', { className: 'xb-btn ghost', style: { height: 36 }, onClick: openTour }, h(Icon, { name: 'book', size: 13 }), tx(t, 'tour.featureList')),
            ),
          ),
          tourNode,
        );
      }

      /* ---------- 派生 ---------- */
      const src = sourceInfo(review, t);
      const trig = review ? triggerInfo(review.trigger, t) : null;
      const rolesList = review ? ((review.roles && review.roles.length)
        ? review.roles.map((r) => ({ id: r.id, name: r.name, ok: r.ok, verdict: r.verdict, findings: r.findings || [], proposals: r.proposals || [], error: r.error, ms: r.ms }))
        : (review.roleSummaries || []).map((r, i) => ({ id: 'r' + i, name: r.role, ok: true, verdict: r.verdict, findings: [], proposals: [], error: null, ms: null }))) : [];
      const okRoles = rolesList.filter((r) => r.ok).length;
      const options = review ? (review.options || []) : [];
      const isHistory = !!(review && state && state.review && review.id !== state.review.id);
      const latestId = state && state.review ? state.review.id : '';
      const presets = t && t('guide.analyze') === 'Re-analyze' ? FOCUS_PRESETS_EN : FOCUS_PRESETS;
      const roleOrder = ROLE_DEFS.map((d) => {
        const r = rolesList.find((x) => roleMeta(x).id === d.id);
        return { def: d, role: r || null };
      });

      return h('div', { className: 'xb-root' }, h(StyleTag),
        appbar(h(React.Fragment, null, autoCtl, helpBtn)),
        /* 上下文：工程 + 历史 */
        h('div', { className: 'xb-context' },
          h(ProjectSwitcher, { state, project, onSelect: selectProject, disabled: running || !!localBusy, t }),
          reviews.length ? h('button', {
            type: 'button', className: 'xb-ghostbtn xb-history-btn' + (historyOpen || isHistory ? ' on' : ''), title: tx(t, 'guide.history'),
            onClick: () => setHistoryOpen((v) => !v),
          }, h(Icon, { name: 'history', size: 14 }), h('span', { className: 'xb-lbl-full' }, tx(t, 'guide.history')), h('span', { className: 'cnt' }, String(reviews.length))) : null,
          historyOpen ? h('div', { className: 'xb-menu xb-hist-menu', role: 'menu' },
            h('div', { className: 'xb-pop-title' }, h(Icon, { name: 'history', size: 12 }), tx(t, 'guide.history')),
            reviews.length ? reviews.map((rv) => {
              const s = sourceInfo(rv, t);
              return h('button', {
                key: rv.id, type: 'button', className: 'xb-pop-row', style: { alignItems: 'flex-start' },
                onClick: async () => { setHistoryOpen(false); if (!rv.id || (review && review.id === rv.id)) return; await loadReview(rv.id); },
              },
                h('span', { className: 'icbox', style: { background: rv.id === (review && review.id) ? 'rgba(124,108,255,.24)' : undefined, color: rv.id === (review && review.id) ? '#cfc7ff' : undefined } }, h(Icon, { name: rv.id === (review && review.id) ? 'check' : 'sparkles', size: 13 })),
                h('span', { style: { flex: 1, minWidth: 0 } },
                  h('span', { style: { display: 'block', whiteSpace: 'normal', lineHeight: 1.45, fontSize: 11.8 } }, rv.headline || '评审'),
                  h('span', { className: 'sub' }, h('span', { className: 'xb-tag ' + (s.tone === 'gray' ? 'gray' : s.tone), style: { height: 17, fontSize: 9.6, padding: '0 5px', marginRight: 4 } }, tx(t, s.key)), dateTimeOf(rv.createdAt) + ' · ' + (rv.options || 0) + ' 个方案'),
                ),
              );
            }) : h('div', { className: 'xb-menu-empty' }, tx(t, 'guide.historyEmpty')),
            h('div', { className: 'xb-menu-foot' }, h(Icon, { name: 'clock', size: 11 }), h('span', null, tx(t, 'guide.reviewCount', { n: reviews.length })), h('span', { className: 'path' }, '保留最近 12 次')),
          ) : null,
        ),
        /* 聚焦 + 重新分析 */
        h('div', { className: 'xb-focusbar' },
          h('div', { className: 'xb-focus-row' },
            h('div', { className: 'xb-inputwrap' },
              h('span', { className: 'ic' }, h(Icon, { name: 'search', size: 14 })),
              h('input', {
                ref: focusRef, type: 'text', value: focus, placeholder: tx(t, 'guide.focusPh'), disabled: running,
                onChange: (e) => setFocus(e.target.value),
                onKeyDown: (e) => { if (e.key === 'Enter' && !running) { e.preventDefault(); runAnalyze(); } },
              }),
              focus ? h('button', { type: 'button', className: 'clr', title: tx(t, 'guide.focus.clear'), onClick: () => { setFocus(''); try { focusRef.current && focusRef.current.focus(); } catch (e) {} } }, h(Icon, { name: 'x', size: 11 })) : null,
            ),
            h('button', {
              type: 'button', className: 'xb-btn sm violet', style: { height: 36 }, disabled: running || !!localBusy || !project, onClick: runAnalyze, title: tx(t, 'guide.analyze'),
            }, h(Icon, { name: running ? 'loader' : 'sparkles', size: 13, spin: running }), running ? tx(t, 'guide.analyzing') : tx(t, 'guide.analyze')),
          ),
          h('div', { className: 'xb-presets' },
            h('span', { className: 'pl' }, tx(t, 'guide.focusPresets')),
            presets.map(([val, label]) => h('button', {
              key: val, type: 'button', className: 'xb-preset' + (focus === val ? ' on' : ''), disabled: running,
              onClick: () => setFocus((cur) => (cur === val ? '' : val)),
            }, label)),
          ),
        ),
        /* 内容 */
        h('div', { className: 'xb-guide-body', id: 'xb-guide-scroll' },
          isHistory ? h('div', { className: 'xb-inline-banner warn' },
            h(Icon, { name: 'history', size: 13 }),
            h('span', { style: { flex: 1, minWidth: 0 } }, tx(t, 'guide.viewingHistory') + ' · ' + dateTimeOf(review.createdAt)),
            h('button', { type: 'button', className: 'xb-btn xs', onClick: () => loadReview(latestId) }, h(Icon, { name: 'arrowRight', size: 11 }), tx(t, 'guide.backLatest')),
          ) : null,
          running && review ? h('div', { className: 'xb-inline-banner' }, h(Spinner, { size: 13 }), tx(t, 'guide.running.again')) : null,
          review && (review.source === 'heuristic-fallback' || review.source === 'heuristic') ? h('div', { className: 'xb-note warn' }, h('span', { className: 'ic' }, h(Icon, { name: 'info', size: 13 })), h('span', null, tx(t, 'guide.llmOff'))) : null,
          !review && running ? h('div', { className: 'xb-run' },
            h('div', { className: 'xb-run-hero' },
              h('span', { className: 'orb' }, h(Icon, { name: 'sparkles', size: 19 })),
              h('div', { className: 'tt' },
                h('div', { className: 't' }, tx(t, 'guide.running.title')),
                h('div', { className: 'd' }, tx(t, 'guide.running.desc')),
              ),
            ),
            h('div', { className: 'xb-role-grid' },
              ROLE_DEFS.map((d, i) => h('div', { key: d.id, className: 'xb-role-tile', style: { '--tc': d.color, '--tb': d.bg, animationDelay: (i * 0.1) + 's' } },
                h('span', { className: 'a' }, h(Icon, { name: d.icon, size: 15 })),
                h('span', { className: 'n' }, d.label),
                h('span', { className: 'dot' }),
              )),
            ),
            h('div', { className: 'xb-panel', style: { gap: 9 } },
              h('div', { className: 'xb-skel h22 w40' }), h('div', { className: 'xb-skel w90', style: { width: '90%' } }), h('div', { className: 'xb-skel w70' }),
              h('div', { className: 'xb-skel h44' }), h('div', { className: 'xb-skel h44' }),
            ),
            h('div', { className: 'xb-panel', style: { gap: 9 } },
              h('div', { className: 'xb-skel h22 w30' }), h('div', { className: 'xb-skel w80' }), h('div', { className: 'xb-skel w60' }),
            ),
          ) : null,
          !review && !running ? h('div', { className: 'xb-empty' },
            h('div', { className: 'art' }, h(Icon, { name: 'sparkles', size: 30 })),
            h('div', { className: 't' }, tx(t, 'guide.empty.title')),
            h('div', { className: 'd' }, tx(t, 'guide.empty.desc')),
            h('div', { className: 'xb-hero-roles', style: { justifyContent: 'center', borderTop: 0, paddingTop: 2, marginTop: 1 } },
              ROLE_DEFS.map((d) => h('span', { key: d.id, className: 'xb-rolepill', style: { background: d.bg, borderColor: 'transparent', color: d.color } },
                h('span', { className: 'ra', style: { background: 'rgba(0,0,0,.18)', color: d.color } }, h(Icon, { name: d.icon, size: 10 })),
                h('span', { className: 'rname xb-lbl-full' }, d.label), h('span', { className: 'rname xb-lbl-short' }, d.short),
              )),
            ),
            h('div', { className: 'tip' }, tx(t, 'guide.empty.note')),
            error ? h('div', { className: 'xb-note err', style: { maxWidth: 380 } }, h('span', { className: 'ic' }, h(Icon, { name: 'alert', size: 13 })), h('span', null, error)) : null,
            h('div', { className: 'acts' },
              h('button', { type: 'button', className: 'xb-btn primary lg', disabled: running || !!localBusy, onClick: runAnalyze }, h(Icon, { name: running ? 'loader' : 'sparkles', size: 14, spin: running }), tx(t, 'guide.empty.cta')),
              h('button', { type: 'button', className: 'xb-btn ghost', onClick: openTour }, h(Icon, { name: 'book', size: 13 }), tx(t, 'tour.featureList')),
            ),
          ) : null,
          review ? h(React.Fragment, null,
            /* Hero */
            h('div', { className: 'xb-hero' },
              h('div', { className: 'eyebrow' },
                h('span', { className: 'spark' }, h(Icon, { name: 'sparkles', size: 12 })),
                'AI DIRECTOR · 现状判断',
                h('span', { className: 'xb-tag ' + (src.tone === 'gray' ? 'gray' : src.tone) }, tx(t, src.key)),
                review.focus ? h('span', { className: 'xb-tag amber' }, tx(t, 'guide.focusTag') + '：' + review.focus) : null,
                justUpdated ? h('span', { className: 'xb-tag green' }, h(Icon, { name: 'check', size: 9 }), tx(t, 'guide.justUpdated')) : null,
              ),
              h('div', { className: 'hl' }, review.headline || '—'),
              review.assessment ? h('div', { className: 'as' }, review.assessment) : null,
              roleOrder.length ? h('div', { className: 'xb-hero-roles' },
                h('span', { className: 'lab' }, '评审团'),
                roleOrder.map(({ def, role }) => h('span', { key: def.id, className: 'xb-rolepill' + (role && !role.ok ? ' fail' : ''), title: role && role.verdict ? role.verdict : def.label },
                  h('span', { className: 'ra', style: { background: def.bg, color: def.color } }, h(Icon, { name: def.icon, size: 10 })),
                  h('span', { className: 'rname xb-lbl-full' }, def.label), h('span', { className: 'rname xb-lbl-short' }, def.short),
                  h('span', { className: 'rdot' }),
                )),
                h('span', { className: 'xb-tag ' + (okRoles === rolesList.length ? 'green' : 'amber'), style: { marginLeft: 'auto' } }, tx(t, 'guide.rolesOk', { n: okRoles })),
              ) : null,
              h('div', { className: 'xb-hero-meta' },
                trig ? h('span', { className: 'mi', title: review.trigger || '' }, h(Icon, { name: trig.auto ? 'refresh' : 'gamepad', size: 11 }), tx(t, 'guide.trigger') + '：', h('b', null, trig.text)) : null,
                review.createdAt ? h('span', { className: 'mi', title: review.createdAt }, h(Icon, { name: 'clock', size: 11 }), h('b', null, dateTimeOf(review.createdAt)), ' · ' + timeAgo(review.createdAt)) : null,
                review.model ? h('span', { className: 'mi', title: review.model }, h(Icon, { name: 'sparkles', size: 11 }), h('b', null, modelShort(review.model))) : null,
                reviews.length > 1 ? h('span', { className: 'mi' }, h(Icon, { name: 'history', size: 11 }), tx(t, 'guide.reviewCount', { n: reviews.length })) : null,
              ),
            ),
            /* ===== v2.5 开发向导：我在哪 → 全流程体检 → 现在只做这一件事 ===== */
            review.guide ? (() => {
              const gd = review.guide;
              const gst = gd.stage || {};
              const sc = (k) => 'xb-v25-score ' + (k || 'unknown');
              const stepCls = (st2) => (st2.current ? ' now' : (st2.status === 'done' ? ' done' : (st2.status === 'doing' ? ' doing' : ' todo')));
              return h('div', { className: 'xb-v25' },
                h('div', { className: 'xb-v25-head' },
                  h('div', { className: 'xb-v25-hl' },
                    h('span', { className: 'xb-v25-eye' }, h(Icon, { name: 'book', size: 12 }), tx(t, 'guide.v25.journey')),
                    h('span', { className: 'xb-v25-prog' }, tx(t, 'guide.v25.progress', { done: gd.progress.done, total: gd.progress.total })),
                  ),
                  h('div', { className: 'xb-v25-bar' }, h('i', { style: { width: Math.max(4, gd.progress.percent || 0) + '%' } })),
                ),
                h('div', { className: 'xb-v25-steps' },
                  (gd.stages || []).map((s) => h('div', { key: s.id, className: 'xb-v25-step' + stepCls(s), title: s.plain },
                    h('span', { className: 'num' }, s.status === 'done' ? h(Icon, { name: 'check', size: 11 }) : String(s.index)),
                    h('span', { className: 'nm' }, s.name),
                    h('span', { className: 'stl' }, s.current ? tx(t, 'guide.v25.stepNow') : (s.status === 'done' ? tx(t, 'guide.v25.stepDone') : tx(t, 'guide.v25.stepTodo'))),
                  )),
                ),
                h('div', { className: 'xb-v25-now' },
                  h('span', { className: 'badge' }, h(Icon, { name: 'target', size: 12 }), tx(t, 'guide.v25.youAreHere')),
                  h('div', { className: 'ttl' }, gst.headline || ''),
                  h('div', { className: 'dsc' }, gst.detail || ''),
                  gst.evidence ? h('div', { className: 'ev' }, h(Icon, { name: 'search', size: 10 }), gst.evidence) : null,
                ),
                h('div', { className: 'xb-v25-sec' }, h('span', { className: 'ic' }, h(Icon, { name: 'shield', size: 13 })), tx(t, 'guide.v25.checkup'), h('span', { className: 'hint' }, tx(t, 'guide.v25.checkupHint'))),
                h('div', { className: 'xb-v25-scores' },
                  (gd.scores || []).map((s) => h('div', { key: s.key, className: sc(s.status) },
                    h('div', { className: 'top' },
                      h('span', { className: 'lb' }, s.label),
                      h('span', { className: 'pill ' + (s.status || 'unknown') }, tx(t, 'guide.v25.status.' + (s.status || 'unknown'))),
                    ),
                    h('div', { className: 'pl' }, s.plain),
                    s.evidence ? h('div', { className: 'ev' }, s.evidence) : null,
                  )),
                ),
                h('div', { className: 'xb-v25-next' },
                  h('div', { className: 'hd' },
                    h('span', { className: 'sp' }, h(Icon, { name: 'sparkles', size: 13 })),
                    tx(t, 'guide.v25.next'),
                    gd.nextStep.time ? h('span', { className: 'time' }, h(Icon, { name: 'clock', size: 10 }), gd.nextStep.time) : null,
                  ),
                  h('div', { className: 'ttl' }, gd.nextStep.title),
                  h('div', { className: 'pl' }, gd.nextStep.plain),
                  gd.nextStep.why ? h('div', { className: 'why' }, h('b', null, tx(t, 'guide.v25.why') + '：'), gd.nextStep.why) : null,
                  gd.nextStep.steps && gd.nextStep.steps.length ? h('ol', { className: 'steps' }, gd.nextStep.steps.map((x, i) => h('li', { key: i }, h('span', { className: 'n' }, i + 1), h('span', null, x)))) : null,
                  gd.nextStep.doneWhen ? h('div', { className: 'done' }, h(Icon, { name: 'checkCircle', size: 12 }), h('span', null, h('b', null, tx(t, 'guide.v25.doneWhen') + '：'), gd.nextStep.doneWhen)) : null,
                  h('div', { className: 'acts' },
                    h('button', { type: 'button', className: 'xb-btn sm primary', onClick: async () => { const ok = await copyText(gd.nextStep.prompt || gd.nextStep.title); showToast(tx(t, 'guide.v25.copiedPrompt'), ok ? 'ok' : 'warn'); } }, h(Icon, { name: 'copy', size: 12 }), tx(t, 'guide.v25.copyPrompt')),
                    h('button', { type: 'button', className: 'xb-btn sm', onClick: () => { setFocus(gd.nextStep.title); try { focusRef.current && focusRef.current.focus(); } catch (e) {} } }, h(Icon, { name: 'search', size: 11 }), tx(t, 'guide.v25.useFocus')),
                  ),
                ),
                gd.terms && gd.terms.length ? h('details', { className: 'xb-v25-terms' },
                  h('summary', null, h(Icon, { name: 'helpCircle', size: 12 }), tx(t, 'guide.v25.terms'), h('span', { className: 'hint' }, tx(t, 'guide.v25.termsHint'))),
                  h('div', { className: 'grid' }, gd.terms.map((x, i) => h('div', { key: i, className: 't' }, h('b', null, x.term), h('span', null, x.plain)))),
                ) : null,
              );
            })() : null,
            /* 亮点 */
            Array.isArray(review.strengths) && review.strengths.length ? h(React.Fragment, null,
              h('div', { className: 'xb-sec green' }, h('span', { className: 'si' }, h(Icon, { name: 'checkCircle', size: 13 })), h('span', { className: 'st' }, tx(t, 'guide.strengths')), h('span', { className: 'sn' }, review.strengths.length), h('span', { className: 'line' })),
              h('div', { className: 'xb-panel green' },
                review.strengths.slice(0, 6).map((s, i) => h('div', { key: i, className: 'xb-strength' }, h('span', { className: 'ci' }, h(Icon, { name: 'check', size: 11 })), h('span', null, s))),
              ),
            ) : null,
            /* 问题 */
            Array.isArray(review.problems) && review.problems.length ? h(React.Fragment, null,
              h('div', { className: 'xb-sec rose' }, h('span', { className: 'si' }, h(Icon, { name: 'alertCircle', size: 13 })), h('span', { className: 'st' }, tx(t, 'guide.problems')), h('span', { className: 'sn' }, review.problems.length), h('span', { className: 'line' })),
              h('div', { className: 'xb-panel' },
                review.problems.slice(0, 7).map((p, i) => h('div', { key: i, className: 'xb-prob ' + sevOf(p.severity) },
                  h('span', { className: 'sev' }, tx(t, 'guide.sev.' + sevOf(p.severity))),
                  h('span', { className: 'pc' },
                    h('span', { className: 'pt' }, p.problem),
                    p.evidence ? h('span', { className: 'pe' }, h('span', { className: 'qi' }, h(Icon, { name: 'search', size: 10 })), h('span', null, p.evidence)) : null,
                  ),
                )),
              ),
            ) : null,
            /* 分歧 */
            Array.isArray(review.disagreements) && review.disagreements.length ? h(React.Fragment, null,
              h('div', { className: 'xb-sec amber' }, h('span', { className: 'si' }, h(Icon, { name: 'users', size: 13 })), h('span', { className: 'st' }, tx(t, 'guide.disagreements')), h('span', { className: 'sn' }, review.disagreements.length), h('span', { className: 'line' })),
              review.disagreements.slice(0, 3).map((d, i) => h('div', { key: i, className: 'xb-disagree' },
                h('div', { className: 'dt' }, h('span', { className: 'di' }, h(Icon, { name: 'sliders', size: 12 })), d.topic || '取舍'),
                (d.views || []).map((v, j) => { const m = roleMeta(v.role); return h('div', { key: j, className: 'view' },
                  h('span', { className: 'vr' }, h('span', { className: 'ra', style: { background: m.bg, color: m.color } }, h(Icon, { name: m.icon, size: 10 })), v.role + '：'),
                  h('span', null, v.stance),
                ); }),
                d.takeaway || d.producer ? h('div', { className: 'prod' }, h('span', { className: 'pi' }, h(Icon, { name: 'lightbulb', size: 12 })), h('span', null, h('b', null, '制作人取舍：'), d.takeaway || d.producer)) : null,
              )),
            ) : null,
            /* 方案 */
            h('div', { className: 'xb-sec violet' }, h('span', { className: 'si' }, h(Icon, { name: 'rocket', size: 13 })), h('span', { className: 'st' }, tx(t, 'guide.options')), h('span', { className: 'sn' }, options.length), h('span', { className: 'line' })),
            h('div', { style: { fontSize: 11.4, lineHeight: 1.6, color: 'var(--xb-text-3)', margin: '-2px 2px 0' } }, tx(t, 'guide.optionsDesc')),
            options.map((o, i) => {
              const expanded = expandedOpts[o.id] !== undefined ? expandedOpts[o.id] : !!o.recommended;
              const sent = sentOpts[o.id];
              const busySend = localBusy === 'opt:' + o.id + ':send';
              const busyDraft = localBusy === 'opt:' + o.id + ':draft';
              const busyCopy = localBusy === 'opt:' + o.id + ':copy';
              const catToneKey = catTone(o.category);
              const effortTxt = tx(t, 'guide.effort.' + (o.effort || 'M'));
              const impactTxt = tx(t, 'guide.impact.' + (o.impact || 'medium'));
              return h('div', { key: o.id, className: 'xb-opt' + (o.recommended ? ' rec' : '') + (sent ? ' sent' : ''), style: { animationDelay: Math.min(i * 50, 220) + 'ms' } },
                h('div', { className: 'xb-opt-top' },
                  h('span', { className: 'xb-rank' }, String(o.rank || i + 1)),
                  h('div', { className: 'xb-opt-title' },
                    h('div', { className: 't' }, o.title, o.recommended ? h('span', { className: 'xb-rec-star' }, h(Icon, { name: 'star', size: 10 }), tx(t, 'guide.recommended')) : null),
                    (o.plain || o.oneLiner) ? h('div', { className: 'ol' }, o.plain || o.oneLiner) : null,
                  ),
                ),
                h('div', { className: 'xb-opt-tags' },
                  o.category ? h('span', { className: 'xb-tag ' + catToneKey }, o.category) : null,
                  h('span', { className: 'xb-tag gray', title: tx(t, 'guide.effort') }, tx(t, 'guide.effort') + ' ' + effortTxt),
                  o.time ? h('span', { className: 'xb-tag gray', title: tx(t, 'guide.effort') }, h(Icon, { name: 'clock', size: 9 }), o.time) : null,
                  h('span', { className: 'xb-tag ' + (o.impact === 'high' ? 'amber' : 'gray'), title: tx(t, 'guide.impact') }, impactTxt),
                  o.files && o.files.length ? h('span', { className: 'xb-tag gray', title: (o.files || []).map((f) => shortFile(f, review.projectDir)).join('\n') }, h(Icon, { name: 'code', size: 9 }), o.files.length + ' 个文件') : null,
                ),
                o.whyNow ? h('div', { className: 'xb-opt-why' }, h('b', null, tx(t, 'guide.why') + '：'), o.whyNow) : null,
                o.whatYouGet ? h('div', { className: 'xb-opt-get' }, h('span', { className: 'ic' }, h(Icon, { name: 'checkCircle', size: 11 })), h('span', null, h('b', null, tx(t, 'guide.v25.whatGet') + '：'), o.whatYouGet)) : null,
                expanded ? h('div', { className: 'xb-opt-detail' },
                  o.evidence && o.evidence.length ? h('div', null,
                    h('div', { className: 'dl' }, h('span', { className: 'ic' }, h(Icon, { name: 'search', size: 11 })), tx(t, 'guide.evidence')),
                    h('ul', null, o.evidence.slice(0, 6).map((e, k) => h('li', { key: k }, h('span', { className: 'b' }), h('span', null, e)))),
                  ) : null,
                  o.plan && o.plan.length ? h('div', null,
                    h('div', { className: 'dl' }, h('span', { className: 'ic' }, h(Icon, { name: 'layers', size: 11 })), tx(t, 'guide.plan')),
                    h('ol', null, o.plan.slice(0, 6).map((p, k) => h('li', { key: k }, h('span', { className: 'n' }, k + 1), h('span', null, p)))),
                  ) : null,
                  o.files && o.files.length ? h('div', null,
                    h('div', { className: 'dl' }, h('span', { className: 'ic' }, h(Icon, { name: 'code', size: 11 })), tx(t, 'guide.files')),
                    h('div', { className: 'xb-filechips' }, o.files.map((f, k) => h('span', { key: k, className: 'xb-filechip', title: f }, shortFile(f, review.projectDir)))),
                  ) : null,
                  o.doneWhen ? h('div', { className: 'xb-opt-done' }, h('span', { className: 'ic' }, h(Icon, { name: 'checkCircle', size: 12 })), h('span', null, h('b', null, tx(t, 'guide.v25.doneWhen') + '：'), o.doneWhen)) : null,
                  o.risk ? h('div', { className: 'xb-opt-risk' }, h('span', { className: 'ic' }, h(Icon, { name: 'alert', size: 12 })), h('span', null, h('b', null, tx(t, 'guide.risk') + '：'), o.risk)) : null,
                ) : null,
                sent ? h('div', { className: 'xb-sentbar' },
                  h(Icon, { name: sent === 'draft' ? 'arrowRight' : 'checkCircle', size: 13 }),
                  sent === 'draft' ? tx(t, 'guide.draftDone') : sent === 'queued' ? tx(t, 'guide.appliedQueued') : tx(t, 'guide.applied'),
                ) : null,
                h('div', { className: 'xb-opt-actions' },
                  h('button', { type: 'button', className: 'xb-btn sm primary', disabled: !!localBusy || !!actionBusy, onClick: () => applyOption(o, 'send'), title: tx(t, 'guide.apply') },
                    h(Icon, { name: busySend ? 'loader' : 'send', size: 12, spin: busySend }), busySend ? tx(t, 'guide.applying') : tx(t, 'guide.apply')),
                  h('button', { type: 'button', className: 'xb-btn sm', disabled: !!localBusy || !!actionBusy, onClick: () => applyOption(o, 'draft'), title: tx(t, 'guide.draft') },
                    h(Icon, { name: busyDraft ? 'loader' : 'arrowRight', size: 12, spin: busyDraft }), tx(t, 'guide.draft')),
                  h('button', { type: 'button', className: 'xb-btn sm ghost', disabled: !!localBusy || !!actionBusy, onClick: () => applyOption(o, 'copy'), title: tx(t, 'guide.copyPlan') },
                    h(Icon, { name: busyCopy ? 'loader' : 'copy', size: 12, spin: busyCopy }), tx(t, 'guide.copyPlan')),
                  h('span', { className: 'spacer' }),
                  h('button', { type: 'button', className: 'linkbtn' + (expanded ? ' open' : ''), onClick: () => toggleExpand(o) },
                    tx(t, expanded ? 'guide.hideDetails' : 'guide.details'), h(Icon, { name: 'chevronDown', size: 12 })),
                ),
              );
            }),
            /* 待拍板 */
            review.nextQuestion ? h('div', { className: 'xb-next' },
              h('span', { className: 'ni' }, h(Icon, { name: 'lightbulb', size: 15 })),
              h('div', { className: 'nc' }, h('div', { className: 'nt' }, h(Icon, { name: 'sparkles', size: 11 }), tx(t, 'guide.nextQuestion')), h('div', { className: 'nq' }, review.nextQuestion)),
            ) : null,
            /* 角色意见 */
            rolesList.length ? h('div', { className: 'xb-roles' + (rolesOpen ? ' open' : '') },
              h('button', { type: 'button', className: 'xb-roles-head', onClick: () => setRolesOpen((v) => !v), 'aria-expanded': rolesOpen },
                h('span', { className: 'ri' }, h(Icon, { name: 'users', size: 15 })),
                h('span', { className: 'rt' },
                  h('span', { className: 't' }, tx(t, 'guide.roleOpinions'), h('span', { className: 'xb-tag ' + (okRoles === rolesList.length ? 'green' : 'amber') }, tx(t, 'guide.rolesOk', { n: okRoles }))),
                  h('span', { className: 's' }, tx(t, 'guide.roleOpinionsHint')),
                ),
                h('span', { className: 'caret' }, h(Icon, { name: 'chevronDown', size: 15 })),
              ),
              rolesOpen ? h('div', { className: 'xb-role-list' },
                rolesList.map((r, i) => {
                  const m = roleMeta(r);
                  const findings = (r.findings || []).slice(0, 3);
                  const props = (r.proposals || []).slice(0, 2);
                  return h('div', { key: r.id || i, className: 'xb-role-card' + (r.ok ? '' : ' fail') },
                    h('div', { className: 'xb-role-head' },
                      h('span', { className: 'xb-role-av', style: { background: m.bg, color: m.color } }, h(Icon, { name: m.icon, size: 15 })),
                      h('span', { className: 'rn' },
                        h('span', { className: 'n' }, m.label, r.ok ? null : h('span', { className: 'xb-tag amber', style: { height: 17, fontSize: 9.6 } }, tx(t, 'guide.roleFailed'))),
                        h('span', { className: 'st' }, r.ok ? tx(t, 'guide.roleDone') + (r.ms ? ' · ' + (r.ms / 1000).toFixed(1) + 's' : '') : (r.error || '')),
                      ),
                    ),
                    r.verdict ? h('div', { className: 'xb-role-verdict' }, r.verdict) : null,
                    findings.length ? h('div', { className: 'xb-role-findings' },
                      findings.map((f, k) => h('div', { key: k, className: 'xb-role-finding ' + sevOf(f.severity) },
                        h('span', { className: 'sd' }),
                        h('span', null, f.issue, f.evidence ? h('span', { className: 'fe' }, '（' + f.evidence + '）') : null),
                      )),
                    ) : null,
                    props.length ? h('div', { className: 'xb-role-props' },
                      props.map((p, k) => h('div', { key: k, className: 'rp' }, h('span', { className: 'ic' }, h(Icon, { name: 'lightbulb', size: 10 })), h('span', null, h('b', null, '提案：'), p.title + (p.why ? ' — ' + p.why : '')))),
                    ) : null,
                  );
                }),
              ) : null,
            ) : null,
            h('div', { className: 'xb-footnote' }, tx(t, 'guide.footer')),
          ) : null,
        ),
        toastNode,
        tourNode,
      );
    }

    /* ============================== 顶栏「游戏」入口 ============================== */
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
        h(BrandMark, { size: 20, style: { borderRadius: 6.5 } }),
        h('span', null, tx(t, 'header.btn')),
        info.hasProject ? h('span', { className: 'hd' }) : null,
      );
    }


    /* ============================== 插件详情 · 3D 演示 ============================== */
    const INTRO3D_CSS = `
.xb3di { margin: 36px 0 10px; scroll-margin-top: 28px; font-family: inherit; color: var(--dsw-alias-label-primary, #e9edf8); }
.xb3di-kicker { font-size: 9.5px; letter-spacing: 2.8px; color: var(--dsw-alias-state-warn-primary, #c99a57); font-weight: 650; }
.xb3di-h2 { margin: 6px 0 4px; font-size: 26px; line-height: 1.25; font-weight: 650; letter-spacing: .3px; }
.xb3di-sub { margin: 0 0 16px; font-size: 13px; line-height: 1.75; color: var(--dsw-alias-label-secondary, #9aa0b5); max-width: 780px; }
.xb3di-frame { position: relative; border-radius: 16px; overflow: hidden; border: 1px solid var(--dsw-alias-border-l2, rgba(140,160,200,.25)); background: #04060f; box-shadow: 0 24px 60px -28px rgba(0,0,0,.65), 0 2px 10px rgba(0,0,0,.25); }
.xb3di-frame iframe { display: block; width: 100%; aspect-ratio: 16 / 9; border: 0; background: #04060f; }
.xb3di-empty { aspect-ratio: 16 / 9; display: grid; place-items: center; color: #9fb0d8; font-size: 13px; background: radial-gradient(ellipse at 50% 40%, #151d46, #04060f 70%); }
.xb3di-hint { margin: 9px 2px 0; font-size: 11px; line-height: 1.6; color: var(--dsw-alias-label-tertiary, #7e869c); display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.xb3di-hint b { color: var(--dsw-alias-label-secondary, #a9afc4); font-weight: 550; }
.xb3di-dot { display: inline-block; width: 5px; height: 5px; border-radius: 50%; background: #66d9a3; box-shadow: 0 0 0 2px rgba(102,217,163,.18); margin-right: 5px; vertical-align: 1px; }
.xb3di-flow { margin-top: 34px; }
.xb3di-flowhead { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.xb3di-h3 { margin: 5px 0 0; font-size: 20px; font-weight: 620; line-height: 1.3; letter-spacing: .2px; }
.xb3di-flowside { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #7e869c); letter-spacing: .4px; white-space: nowrap; padding-bottom: 2px; }
.xb3di-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.xb3di-card { border: 1px solid var(--dsw-alias-border-l2, rgba(140,160,200,.2)); border-radius: 13px; overflow: hidden; background: var(--dsw-alias-bg-layer-3, rgba(255,255,255,.03)); }
.xb3di-thumb { position: relative; aspect-ratio: 16 / 9; overflow: hidden; background: #060914; }
.xb3di-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform .7s cubic-bezier(.2,.65,.2,1); }
.xb3di-card:hover .xb3di-thumb img { transform: scale(1.05); }
.xb3di-thumb:after { content: ""; position: absolute; inset: 0; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); pointer-events: none; }
.xb3di-no { position: absolute; left: 8px; top: 8px; font-family: var(--dsw-font-mono, "SF Mono", Menlo, monospace); font-size: 8px; letter-spacing: 1px; color: #ffe3b6; background: rgba(4,7,16,.62); border: 1px solid rgba(255,207,138,.32); border-radius: 5px; padding: 2px 5px; line-height: 1.2; }
.xb3di-tag { position: absolute; right: 9px; top: 8px; font-family: var(--dsw-font-mono, "SF Mono", Menlo, monospace); font-size: 7.5px; letter-spacing: 1.6px; color: #e8eeff; text-shadow: 0 1px 6px rgba(0,0,0,.85); opacity: .85; }
.xb3di-body { padding: 10px 12px 12px; }
.xb3di-card h4 { margin: 0 0 5px; font-size: 13.5px; font-weight: 620; letter-spacing: .2px; line-height: 1.35; }
.xb3di-card p { margin: 0; font-size: 11.5px; line-height: 1.68; color: var(--dsw-alias-label-secondary, #9aa0b5); }
.xb3di-gates { position: relative; aspect-ratio: 16 / 9; display: flex; align-items: center; justify-content: center; gap: 17px; overflow: hidden;
  background: radial-gradient(ellipse at 46% 42%, #2a2148 0%, #101329 48%, #05070f 100%); }
.xb3di-gates:before { content: ""; position: absolute; inset: 0; background-image: radial-gradient(rgba(190,210,255,.32) .6px, transparent .9px); background-size: 17px 17px; opacity: .32; }
.xb3di-gates .dial { position: relative; width: 96px; height: 96px; flex: 0 0 96px; }
.xb3di-gates .dial svg { width: 100%; height: 100%; display: block; }
.xb3di-gates .num { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; font-family: var(--dsw-font-mono, "SF Mono", Menlo, monospace); }
.xb3di-gates .num b { font-size: 25px; line-height: 1; color: #ffe9c2; font-weight: 500; letter-spacing: -1px; text-shadow: 0 0 18px rgba(255,200,120,.5); }
.xb3di-gates .num i { font-style: normal; font-size: 6.5px; letter-spacing: 1.7px; color: #d6b17a; }
.xb3di-gates .g-txt { position: relative; display: flex; flex-direction: column; gap: 3px; }
.xb3di-gates .g-txt .a { font-family: var(--dsw-font-mono, "SF Mono", Menlo, monospace); font-size: 8.5px; letter-spacing: 2.4px; color: #ffd9a2; }
.xb3di-gates .g-txt .b { font-size: 15px; font-weight: 600; letter-spacing: .5px; color: #f7eedf; }
.xb3di-gates .g-txt .c { font-size: 8.5px; letter-spacing: .4px; color: #9ba7c6; margin-top: 2px; }
.xb3di-foot { margin-top: 14px; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l2, rgba(140,160,200,.2)); background: var(--dsw-alias-bg-layer-3, rgba(255,255,255,.03)); font-size: 11px; line-height: 1.75; color: var(--dsw-alias-label-tertiary, #7e869c); }
.xb3di-foot b { color: var(--dsw-alias-label-secondary, #a9afc4); font-weight: 550; }
.xb3di-badge { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 9px; border-radius: 999px; border: 1px solid rgba(255,200,120,.42); background: rgba(255,183,96,.1); color: #dda963; font-size: 10.5px; letter-spacing: .3px; cursor: pointer; white-space: nowrap; }
.xb3di-badge:hover { background: rgba(255,183,96,.18); color: #f4c583; }
@media (max-width: 860px) {
  .xb3di-h2 { font-size: 22px; } .xb3di-h3 { font-size: 18px; }
  .xb3di-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .xb3di-flowside { display: none; }
}
@media (max-width: 520px) { .xb3di-grid { grid-template-columns: 1fr; } .xb3di-h2 { font-size: 20px; } }
`;
    const INTRO3D_STEPS = {
      zh: [
        ['01', 'CONCEPT', '概念 · 写下一个世界', '把一句话写成世界：永夜回响、沉眠星门、一位无名剑者。', 'step-01-concept.webp'],
        ['02', 'BLOCKOUT', '白模 · 先定尺度与动线', '14m 星环、11 段栈道、6 座孤塔；先定机位、尺度与动线，其余后置。', 'step-02-blockout.webp'],
        ['03', 'WIREFRAME', '线框 · 资产逐件建模', '环石、符文、碎岛、披风与长剑：逐件建出，再核对拓扑与比例。', 'step-03-wireframe.webp'],
        ['04', 'LIGHTING', '灯光 · 让世界有情绪', '冷月 × 暖金 × 星门紫：PBR 材质、体积雾、Bloom 与 ACES 调色。', 'step-04-lighting.webp'],
        ['05', 'FINAL', '成片 · 镜头、HUD 与粒子', '镜头呼吸、鼠标视差、HUD、粒子与水面反射：一帧帧做到可截图。', 'step-05-final.webp'],
      ],
      en: [
        ['01', 'CONCEPT', 'Write the world', 'Turn one line into a world: Evernight Echo, a sleeping gate, a nameless blade.', 'step-01-concept.webp'],
        ['02', 'BLOCKOUT', 'Block the scale & route', 'A 14 m ring, 11 causeway slabs, 6 lone towers: lock camera, scale and route first.', 'step-02-blockout.webp'],
        ['03', 'WIREFRAME', 'Model the assets', 'Ring stones, runes, shards, cloak and blade — modelled piece by piece, topology checked.', 'step-03-wireframe.webp'],
        ['04', 'LIGHTING', 'Give the world a mood', 'Cold moon × warm gold × gate violet: PBR materials, volumetric haze, bloom and an ACES grade.', 'step-04-lighting.webp'],
        ['05', 'FINAL', 'Camera, HUD, particles', 'Camera breathing, mouse parallax, HUD, particles and water reflections — screenshot-ready.', 'step-05-final-en.webp'],
      ],
    };
    function Intro3DGateDial() {
      const ticks = [];
      for (let i = 0; i < 24; i++) {
        const long = i % 4 === 0;
        ticks.push(h('line', { key: i, x1: 60 + Math.cos((i / 24) * Math.PI * 2) * 44, y1: 60 + Math.sin((i / 24) * Math.PI * 2) * 44, x2: 60 + Math.cos((i / 24) * Math.PI * 2) * (long ? 53 : 49), y2: 60 + Math.sin((i / 24) * Math.PI * 2) * (long ? 53 : 49), stroke: long ? '#ffd59b' : 'rgba(255,205,140,.42)', strokeWidth: long ? 1.6 : 1, strokeLinecap: 'round' }));
      }
      return h('svg', { viewBox: '0 0 120 120', 'aria-hidden': true },
        h('circle', { cx: 60, cy: 60, r: 42, fill: 'none', stroke: 'rgba(255,208,140,.26)', strokeWidth: 1 }),
        h('circle', { cx: 60, cy: 60, r: 37, fill: 'rgba(255,202,120,.04)', stroke: 'rgba(150,190,255,.22)', strokeWidth: 1, strokeDasharray: '1.5 4.2' }),
        ticks,
        h('circle', { cx: 60, cy: 60, r: 30, fill: 'rgba(8,10,24,.75)', stroke: 'rgba(255,207,138,.5)', strokeWidth: 1.2 })
      );
    }
    function Intro3DSection(props) {
      const { subject } = props || {};
      const isUs = !!(subject && subject.kind === 'bundle' && subject.pkg && subject.pkg.name === 'dsh-xiaobao-game-engine');
      const [base, setBase] = React.useState(null);
      React.useEffect(() => {
        if (!isUs) return undefined;
        let alive = true;
        discoverBase().then((b) => { if (alive) setBase(b); });
        return () => { alive = false; };
      }, [isUs]);
      if (!isUs) return null;
      const lang = (typeof document !== 'undefined' && String(document.documentElement.lang || '').toLowerCase().startsWith('en')) ? 'en' : 'zh';
      const en = lang === 'en';
      const steps = INTRO3D_STEPS[lang];
      return h('section', { className: 'xb3di', 'aria-label': en ? 'Starfall Gate 3D real-time showcase' : '星陨之门 3D 实机演示' },
        h('style', { dangerouslySetInnerHTML: { __html: INTRO3D_CSS } }),
        h('div', { className: 'xb3di-kicker' }, 'INTERACTIVE · 3D SHOWCASE'),
        h('h2', { className: 'xb3di-h2' }, en ? 'How is a 3D game actually made?' : '一部 3D 游戏，是怎么做出来的？'),
        h('p', { className: 'xb3di-sub' }, en
          ? 'Not a video — a WebGL scene rendered live right here. Switch between Blockout → Wireframe → Lighting → Final, then scroll on for the whole 3D production pipeline.'
          : '不是录屏，是此刻正在渲染的 WebGL 场景。切换「白模 → 线框 → 灯光 → 成片」四道制作阶段，往下看一整部 3D 游戏的制作全流程。'),
        base
          ? h('div', { className: 'xb3di-frame' }, h('iframe', { src: base + '/intro3d/?lang=' + lang, title: en ? 'Starfall Gate — 3D real-time demo' : '星陨之门 · STARFALL GATE — 3D 实时演示', allow: 'fullscreen', loading: 'eager' }))
          : h('div', { className: 'xb3di-frame xb3di-empty' }, h('div', null, h('span', { className: 'xb3di-dot' }), en ? 'Connecting to the 3D renderer…' : '正在连接 3D 实时渲染…')),
        h('div', { className: 'xb3di-hint' },
          h('span', null, h('b', null, en ? 'Real-time' : '实时渲染'), en ? ' · WebGL 2 / PBR / Bloom / zero pre-rendered assets' : ' · WebGL 2 / PBR / Bloom / 0 张预渲染素材'),
          h('span', null, '·'),
          h('span', null, en ? 'Move the mouse for camera parallax · switch passes from the Making-of panel' : '移动鼠标看镜头视差 · 右侧「制作阶段」可切白模 / 线框 / 灯光 / 成片')
        ),
        h('div', { className: 'xb3di-flow' },
          h('div', { className: 'xb3di-flowhead' },
            h('div', null,
              h('div', { className: 'xb3di-kicker' }, 'MAKING OF · SIX STEPS'),
              h('h3', { className: 'xb3di-h3' }, en ? 'One sentence. A whole playable world.' : '从一句话，到一个可玩的世界')
            ),
            h('div', { className: 'xb3di-flowside' }, en ? 'One scene · six passes · all code-generated' : '同一个场景 · 六道工序 · 全部由代码生成')
          ),
          h('div', { className: 'xb3di-grid' },
            steps.map((st) => h('article', { key: st[0], className: 'xb3di-card' },
              h('div', { className: 'xb3di-thumb' },
                base ? h('img', { src: base + '/intro3d/stills/' + st[4], alt: st[2], loading: 'lazy' }) : null,
                h('span', { className: 'xb3di-no' }, st[0]),
                h('span', { className: 'xb3di-tag' }, st[1])
              ),
              h('div', { className: 'xb3di-body' }, h('h4', null, st[2]), h('p', null, st[3]))
            )),
            h('article', { key: '06', className: 'xb3di-card' },
              h('div', { className: 'xb3di-gates' },
                h('div', { className: 'dial' }, h(Intro3DGateDial), h('div', { className: 'num' }, h('b', null, '24'), h('i', null, 'GATES'))),
                h('div', { className: 'g-txt' },
                  h('span', { className: 'a' }, 'DELIVERY'),
                  h('span', { className: 'b' }, en ? 'Ship with proof' : '交付 · 有据可依'),
                  h('span', { className: 'c' }, en ? '9 auto checks · 24 gates · audit' : '9 项自动验收 · 24 道门禁 · 独立审计')
                )
              ),
              h('div', { className: 'xb3di-body' },
                h('h4', null, en ? '06 · Deliver — automated QA + 24 gates' : '06 · 交付 · 自动验收 + 24 道门禁'),
                h('p', null, en ? '9 automated checks, 24 delivery gates and an independent audit — rollback-ready and iterable.' : '9 项自动验收、24 道交付门禁、独立审计；可回滚、可迭代。')
              )
            )
          )
        ),
        h('div', { className: 'xb3di-foot' }, en
          ? h('span', null, h('b', null, 'Note. '), 'The 3D scene above is an intro concept showcase (100% code-generated). Xiaobao Game Engine currently ships HTML5 single-file and Cocos Creator 3.8 games. The 「Game」 button opens Starry Studio: live preview, selection → AI edit, 5-role AI Director, video review and 24 gates.')
          : h('span', null, h('b', null, '说明 · '), '上述 3D 场景为本介绍页的概念演示（100% 代码生成）；小宝游戏引擎当前产出 HTML5 单文件与 Cocos Creator 3.8 游戏。顶栏「游戏」打开星夜工作台 —— 实时预览 · 选区 AI 直接改 · 5 角色 AI 开发引导 · 视频审片 · 24 道门禁都在那。')
        )
      );
    }
    function Intro3DBadge(props) {
      const { subject } = props || {};
      const isUs = !!(subject && subject.kind === 'bundle' && subject.pkg && subject.pkg.name === 'dsh-xiaobao-game-engine');
      if (!isUs) return null;
      const en = (typeof document !== 'undefined' && String(document.documentElement.lang || '').toLowerCase().startsWith('en'));
      return h('button', {
        type: 'button', className: 'xb3di-badge',
        title: en ? 'Jump to the 3D showcase' : '跳到 3D 实机演示',
        onClick: () => { try { const el = document.querySelector('.xb3di'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} },
      }, '▶ ' + (en ? '3D showcase' : '3D 实机演示'));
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
          ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
            name: 'plugins.detail.section', id: 'xb-game-intro3d', order: 80, locale: NS,
          }, Intro3DSection));
          ctx.slots.inject('plugins.detail.badge', () => ctx.slots.register({
            name: 'plugins.detail.badge', id: 'xb-game-intro3d-badge', order: 20, locale: NS,
          }, Intro3DBadge));
        } catch (e) { try { console.warn('[xb-studio] slot registration failed', e); } catch (e2) {} }
      },
    };
  },
});
